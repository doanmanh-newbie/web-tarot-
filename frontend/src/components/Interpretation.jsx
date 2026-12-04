// Lời giải AI: phần luận giải + khung "Lời khuyên" riêng.
// Prompt backend quy định đoạn cuối luôn bắt đầu bằng "Lời khuyên:"; lời giải cũ không có đoạn này thì hiện nguyên văn.
// cards + onCard: tên lá trong lời giải thành nút bấm mở chi tiết lá đó.
const ADVICE = /^\s*Lời khuyên\s*:\s*/i;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function Linked({ text, cards, onCard }) {
  if (!cards?.length || !onCard) return text;
  // tên dài trước để "Bốn Cốc" không bị "Cốc" nuốt mất; khớp không phân biệt hoa thường
  const names = [...new Set(cards.map((c) => c.card.name_vi))].sort((a, b) => b.length - a.length);
  const byName = Object.fromEntries(cards.map((c) => [c.card.name_vi.toLowerCase(), c]));
  return text.split(new RegExp(`(${names.map(escape).join("|")})`, "gi")).map((part, i) => {
    const card = byName[part.toLowerCase()];
    return card ? (
      <button key={i} type="button" className="card-ref" onClick={() => onCard(card)} title="Xem chi tiết lá">
        {part}
      </button>
    ) : (
      part
    );
  });
}

export default function Interpretation({ text, cards, onCard }) {
  const parts = text.split(/\n\s*\n/);
  const at = parts.findIndex((p) => ADVICE.test(p));
  const body = (at >= 0 ? parts.slice(0, at) : parts).join("\n\n");
  const rest = at >= 0 ? parts.slice(at).join("\n\n").replace(ADVICE, "") : null;
  // bỏ "Lời khuyên:" xong thì chữ đầu thường viết thường ("hãy..."), viết hoa lại cho đúng đầu câu
  const advice = rest && rest.charAt(0).toUpperCase() + rest.slice(1);
  return (
    <>
      {body && (
        <div className="pre-wrap">
          <Linked text={body} cards={cards} onCard={onCard} />
        </div>
      )}
      {advice && (
        <aside className="advice">
          <h3>✦ Lời khuyên</h3>
          <p className="pre-wrap">
            <Linked text={advice} cards={cards} onCard={onCard} />
          </p>
        </aside>
      )}
    </>
  );
}
