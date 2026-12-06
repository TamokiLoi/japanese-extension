export const JLPT_KEIGO_ROWS = [
  { verb: "する", vi: "làm", respectful: "なさいます", humble: "いたします", note: "なさいます nói về việc người cần kính trọng làm. いたします dùng khi nói lịch sự về việc mình hoặc phía mình làm." },
  { verb: "いる", vi: "ở, có mặt", respectful: "いらっしゃいます", humble: "おります", note: "いらっしゃいます cũng dùng cho 行く và 来る. Nhìn từ chỉ nơi chốn để xác định nghĩa." },
  { verb: "行く / 来る", vi: "đi / đến", respectful: "いらっしゃいます / おいでになります", humble: "参ります（まいります） / 伺います（うかがいます）", note: "参ります dùng cho cả đi và đến. 伺います dùng khi mình đến thăm nơi của người cần kính trọng, và còn có nghĩa là hỏi." },
  { verb: "聞く", vi: "hỏi / nghe", respectful: "お聞きになります", humble: "伺います（うかがいます） / 拝聴します（はいちょうします）", note: "Dùng 伺います khi hỏi, chẳng hạn お名前を伺います. 拝聴します dùng khi trân trọng lắng nghe." },
  { verb: "見る", vi: "xem, nhìn", respectful: "ご覧になります（ごらんになります）", humble: "拝見します（はいけんします）", note: "Ví dụ người kia xem tài liệu thì dùng ご覧になります. Khi mình xem tài liệu của người kia, dùng 拝見します." },
  { verb: "言う", vi: "nói", respectful: "おっしゃいます", humble: "申し上げます（もうしあげます）", note: "申し上げます dùng khi mình nói với người cần kính trọng. 申します（もうします） thường gặp khi tự giới thiệu tên." },
  { verb: "食べる / 飲む", vi: "ăn / uống", respectful: "召し上がります（めしあがります）", humble: "いただきます", note: "召し上がります dùng cho người kia ăn hoặc uống. いただきます còn là dạng khiêm nhường của もらう." },
  { verb: "もらう", vi: "nhận", respectful: "お受け取りになります（おうけとりになります）", humble: "いただきます", note: "お受け取りになります phù hợp khi người kia nhận một vật, như tài liệu. 先生から本をいただきました nghĩa là tôi đã nhận sách từ thầy cô." },
  { verb: "くれる", vi: "người khác cho mình", respectful: "くださいます", humble: null, note: "先生が本をくださいました nghĩa là thầy cô đã cho tôi sách. Nếu lấy người nhận làm chủ ngữ, dùng 先生から本をいただきました." },
  { verb: "あげる", vi: "mình cho người khác", respectful: null, humble: "差し上げます（さしあげます）", note: "Dùng khi mình biếu hoặc tặng người cần kính trọng. Ở đây người cho là mình, khác chiều với くださいます." },
  { verb: "知っている", vi: "biết", respectful: "ご存じです（ごぞんじです）", humble: "存じています（ぞんじています）", note: "Khi nói mình biết một người cần kính trọng, có thể dùng 存じ上げています（ぞんじあげています）." },
  { verb: "会う", vi: "gặp", respectful: "お会いになります（おあいになります）", humble: "お目にかかります（おめにかかります）", note: "お目にかかります dùng khi mình gặp người cần kính trọng, chẳng hạn 先生にお目にかかれて光栄です." },
] as const;

export const JLPT_KEIGO_GUIDE_URL = "https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/keigo/chapter2/detail.html";
