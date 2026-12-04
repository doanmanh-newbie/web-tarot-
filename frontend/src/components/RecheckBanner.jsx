import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listReadings } from "../api/readings.js";
import AccuracyRating from "./AccuracyRating.jsx";
import { splitQuestion } from "./Question.jsx";

// Hỏi lại một lần bốc cũ (3–30 ngày trước) xem lời giải có đúng không, khi sự việc đã diễn ra.
// Chấm ngay lúc đọc chỉ đo "nghe có vẻ đúng"; chấm sau vài ngày gần với độ đúng thật hơn.
// Backend lưu rated_at nên trang thống kê tách được hai loại điểm này.
const DAY = 86_400_000;
const KEY = "tarot_recheck_dismissed";
const loadDismissed = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};

// Chưa chấm, hoặc chỉ mới chấm ngay lúc đọc (dưới 1 ngày sau khi bốc)
const needsRecheck = (r, now) => {
  const age = now - new Date(r.created_at);
  const ratedSoon = r.rated_at && new Date(r.rated_at) - new Date(r.created_at) < DAY;
  return r.ai_status === "done" && age >= 3 * DAY && age <= 30 * DAY && (r.accuracy == null || ratedSoon);
};

export default function RecheckBanner() {
  const [reading, setReading] = useState(null);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    const dismissed = loadDismissed();
    listReadings(30)
      .then((rs) => setReading(rs.find((r) => needsRecheck(r, Date.now()) && !dismissed.includes(r.id)) ?? null))
      .catch(() => {}); // chỉ là gợi ý, lỗi thì thôi không hiện
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...loadDismissed(), reading.id].slice(-50)));
    } catch {
      /* trình duyệt chặn lưu: lần sau hỏi lại, không sao */
    }
    setReading(null);
  };

  if (thanks) return <p className="recheck panel small" role="status">Cảm ơn bạn! Điểm chấm lại giúp lời giải ngày càng sát hơn.</p>;
  if (!reading) return null;
  const days = Math.floor((Date.now() - new Date(reading.created_at)) / DAY);
  return (
    <section className="recheck panel" aria-label="Nhìn lại lần bốc cũ">
      <p className="eyebrow left">Nhìn lại sau {days} ngày</p>
      <p>
        Bạn từng hỏi <Link to={`/readings/${reading.id}`} className="question">“{splitQuestion(reading.question).text}”</Link>.
        Giờ sự việc đã rõ hơn, lời giải hôm đó đúng tới đâu?
      </p>
      {/* key: ép AccuracyRating mở sẵn ô chấm dù lần bốc đã có điểm chấm ngay lúc đọc */}
      <AccuracyRating key={reading.id} reading={{ ...reading, accuracy: null }} onRated={() => setThanks(true)} />
      <button className="btn-ghost small" onClick={dismiss}>Bỏ qua</button>
    </section>
  );
}
