// Câu hỏi gửi backend có dạng "Tôi là <đối tượng>. Chủ đề <chủ đề>: <câu hỏi>" (AskPage ghép vào).
// Khi hiển thị thì tách phần ghép thành nhãn, chỉ để lại câu người dùng thật sự gõ.
const PREFIX = /^\s*(?:Tôi là ([^.]{1,60})\.\s*)?(?:Chủ đề ([^:]{1,30}):)?\s*/;
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

export function splitQuestion(question = "") {
  const m = question.match(PREFIX);
  return { persona: cap(m?.[1]?.trim()), topic: cap(m?.[2]?.trim()), text: question.slice(m?.[0].length ?? 0) || question };
}

export default function Question({ text, as: Tag = "blockquote" }) {
  const q = splitQuestion(text);
  return (
    <div className="question-wrap">
      {(q.persona || q.topic) && (
        <p className="question-tags">
          {q.persona && <span className="tag">{q.persona}</span>}
          {q.topic && <span className="tag">{q.topic}</span>}
        </p>
      )}
      <Tag className="question">“{q.text}”</Tag>
    </div>
  );
}
