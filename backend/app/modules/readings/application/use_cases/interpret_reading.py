import logging
from collections.abc import Iterator
from dataclasses import replace

from app.modules.readings.application.ports.ai_interpreter import AIInterpreter, CardForPrompt
from app.modules.readings.application.reading_details import ReadingDetails, ReadingDetailsBuilder
from app.modules.readings.domain.accuracy_stats import split_question
from app.modules.readings.domain.exceptions import InterpretationFailed, ReadingNotFound
from app.modules.readings.domain.reading import AIStatus
from app.modules.readings.domain.reading_repository import ReadingRepository

logger = logging.getLogger(__name__)

_SUITS_VI = {"wands": "Gậy", "cups": "Cốc", "swords": "Kiếm", "pentacles": "Tiền"}
# Chủ đề frontend gửi -> khóa nghĩa theo chủ đề trong cards.details ("Chung" không có nghĩa riêng)
_TOPIC_KEYS = {
    "Tình cảm": "love", "Công việc": "career", "Tài chính": "finance", "Sức khỏe": "health", "Học tập": "study",
}


def _prompt_card(c, topic_key: str | None) -> CardForPrompt:
    details = c.card.details or {}
    side = "reversed" if c.is_reversed else "upright"
    return CardForPrompt(
        name=f"{c.card.name_vi} ({c.card.name})",
        position_label=c.position_label,
        position_description=c.position_description,
        is_reversed=c.is_reversed,
        base_meaning=c.meaning,
        keywords=", ".join(details.get(f"keywords_{side}") or []),
        topic_meaning=(details.get(topic_key) or {}).get(side, "") if topic_key else "",
        arcana="Ẩn Chính" if c.card.arcana == "major" else "Ẩn Phụ",
        suit=_SUITS_VI.get(c.card.suit or "", ""),
        element=details.get("element", ""),
        imagery=details.get("imagery", ""),
    )


class InterpretReading:
    """Nhờ AI diễn giải một reading đã có. Dùng cho lần đầu (sau khi bốc) và cho nút "Giải lại".

    - KHÔNG bốc lại bài, KHÔNG tính thêm lượt (bài đã được lưu và đã tính lượt lúc bốc).
    - AI lỗi thì không ném lỗi ra ngoài: reading được đánh dấu FAILED, người dùng bấm "Giải lại" sau.
    - Reading đã có diễn giải (DONE) thì trả luôn, không gọi AI lần nữa (tiết kiệm quota Gemini).
    - Reading của người khác coi như không tồn tại (ReadingNotFound), không lộ sự tồn tại.
    """

    def __init__(self, readings: ReadingRepository, builder: ReadingDetailsBuilder, ai: AIInterpreter) -> None:
        self._readings = readings
        self._builder = builder
        self._ai = ai

    def describe(self, reading) -> ReadingDetails:
        """Chi tiết reading (lá, vị trí, ý nghĩa) mà không gọi AI."""
        return self._builder.build(reading)

    def _load(self, reading_id: int, user_id: int):
        reading = self._readings.get_by_id(reading_id)
        if reading is None or reading.user_id != user_id:
            raise ReadingNotFound(str(reading_id))
        return reading, self._builder.build(reading)

    @staticmethod
    def _prompt_cards(reading, details: ReadingDetails) -> list[CardForPrompt]:
        topic_key = _TOPIC_KEYS.get(split_question(reading.question)[1])
        return [_prompt_card(c, topic_key) for c in details.cards]

    def _save(self, reading_id: int, text: str | None):
        if text and text.strip():
            return self._readings.update_interpretation(reading_id, text.strip(), AIStatus.DONE, self._ai.version)
        return self._readings.update_interpretation(reading_id, None, AIStatus.FAILED)

    def execute(self, reading_id: int, user_id: int) -> ReadingDetails:
        reading, details = self._load(reading_id, user_id)
        if reading.ai_status is AIStatus.DONE and reading.ai_interpretation:
            return details
        try:
            text = self._ai.interpret(reading.question, details.spread.name, self._prompt_cards(reading, details))
        except InterpretationFailed as exc:
            logger.warning("Diễn giải thất bại cho reading %s: %s", reading_id, exc)
            text = None
        return replace(details, reading=self._save(reading_id, text))

    def stream(self, reading_id: int, user_id: int) -> Iterator[str]:
        """Như execute nhưng trả lời giải theo từng đoạn để hiện dần. Kiểm tra quyền NGAY (trước khi trả
        generator) để lỗi 404 vẫn là response bình thường. Kết thúc luồng mới lưu bản đã làm sạch;
        client nên tải lại reading sau khi luồng xong để lấy bản lưu và ai_status."""
        reading, details = self._load(reading_id, user_id)
        if reading.ai_status is AIStatus.DONE and reading.ai_interpretation:
            return iter([reading.ai_interpretation])
        cards = self._prompt_cards(reading, details)

        def chunks() -> Iterator[str]:
            parts: list[str] = []
            try:
                for chunk in self._ai.interpret_stream(reading.question, details.spread.name, cards):
                    parts.append(chunk)
                    yield chunk
            except InterpretationFailed as exc:
                logger.warning("Diễn giải (stream) thất bại cho reading %s: %s", reading_id, exc)
                self._save(reading_id, None)
                return
            self._save(reading_id, self._ai.finalize("".join(parts)))

        return chunks()
