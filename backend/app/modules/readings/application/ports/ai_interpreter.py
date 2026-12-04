from abc import ABC, abstractmethod
from collections.abc import Iterator
from dataclasses import dataclass


@dataclass
class CardForPrompt:
    name: str                  # vd "Chàng Khờ (The Fool)"
    position_label: str        # vd "Quá khứ"
    position_description: str  # vd "Điều đã ảnh hưởng đến tình huống hiện tại"
    is_reversed: bool
    base_meaning: str          # ý nghĩa gốc từ DB, ĐÚNG chiều xuôi/ngược của lá
    keywords: str = ""         # từ khóa đúng chiều, vd "Khởi đầu, Tự do"
    topic_meaning: str = ""    # nghĩa theo chủ đề câu hỏi (tình cảm, công việc...), đúng chiều; "" nếu không có
    arcana: str = ""           # "Ẩn Chính" | "Ẩn Phụ"
    suit: str = ""             # chất tiếng Việt của Ẩn Phụ ("Gậy", "Cốc", "Kiếm", "Tiền"); "" với Ẩn Chính
    element: str = ""          # nguyên tố: Lửa, Nước, Khí, Đất
    imagery: str = ""          # mô tả hình vẽ trên lá (Rider-Waite), để AI dẫn chi tiết cụ thể thay vì nói chung


class AIInterpreter(ABC):
    version: str = "unknown"  # phiên bản prompt, lưu kèm mỗi lời giải để so độ đúng giữa các phiên bản

    @abstractmethod
    def interpret(self, question: str, spread_name: str, cards: list[CardForPrompt]) -> str:
        """Trả về lời diễn giải. Raise InterpretationFailed nếu lỗi/timeout/nội dung rỗng."""

    def interpret_stream(self, question: str, spread_name: str, cards: list[CardForPrompt]) -> Iterator[str]:
        """Trả lời giải theo từng đoạn để hiện dần cho người dùng. Mặc định: một đoạn duy nhất.
        Raise InterpretationFailed nếu lỗi. Ghép các đoạn rồi qua finalize() mới ra bản để lưu."""
        yield self.interpret(question, spread_name, cards)

    def finalize(self, text: str) -> str:
        """Làm sạch bản ghép từ interpret_stream trước khi lưu (interpret() đã tự làm sạch)."""
        return text
