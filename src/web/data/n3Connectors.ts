export interface N3Connector {
  word: string;
  reading?: string;
  meaning: string;
  tip: string;
  exampleBefore: string;
  exampleAfter: string;
  exampleVi: string;
  vocabId?: string;
}

export const N3_CONNECTOR_GROUPS: readonly { title: string; tip: string; rows: readonly N3Connector[] }[] = [
  {
    title: "Nối các sự việc theo thời gian",
    tip: "Hỏi xem câu sau chỉ tiếp nối sự việc hay cần nhấn rõ nghĩa “sau đó”.",
    rows: [
      { word: "そして", meaning: "Và, rồi", tip: "Nối hai ý hoặc hai việc trong cùng mạch kể. Từ này không tự nói rằng việc trước gây ra việc sau.", exampleBefore: "店に入った。", exampleAfter: "、窓の近くに座った。", exampleVi: "Tôi vào quán rồi ngồi gần cửa sổ.", vocabId: "tango-vocab-n5-1018-そして" },
      { word: "それから", meaning: "Sau đó, rồi tiếp theo", tip: "Đặt việc tiếp theo sau một việc vừa được nhắc đến, thường gặp trong hội thoại khi kể hoặc hướng dẫn.", exampleBefore: "先に宿題をしよう。", exampleAfter: "、ゲームをしよう。", exampleVi: "Hãy làm bài tập trước. Sau đó mình chơi game.", vocabId: "tango-vocab-n5-690-それから" },
      { word: "その後", reading: "そのあと／そのご", meaning: "Sau đó, sau sự kiện ấy", tip: "Chỉ khoảng thời gian sau một mốc đã nêu. Có thể nối với một mốc xa hơn bằng その後しばらくして.", exampleBefore: "大学を卒業した。", exampleAfter: "、大阪で働き始めた。", exampleVi: "Tôi tốt nghiệp đại học. Sau đó tôi bắt đầu làm việc ở Osaka." },
    ],
  },
  {
    title: "Sắp xếp các bước",
    tip: "Nhớ theo cụm まず → 次に → 最後に khi nghe hướng dẫn hoặc đọc quy trình.",
    rows: [
      { word: "まず", meaning: "Trước tiên", tip: "Mở đầu quy trình hoặc nêu việc cần ưu tiên.", exampleBefore: "", exampleAfter: "、材料を用意してください。", exampleVi: "Trước tiên, hãy chuẩn bị nguyên liệu.", vocabId: "tango-vocab-n5-685-まず" },
      { word: "次に", reading: "つぎに", meaning: "Tiếp theo", tip: "Đánh dấu bước hoặc mục tiếp theo trong một danh sách có thứ tự.", exampleBefore: "", exampleAfter: "、野菜を細かく切ります。", exampleVi: "Tiếp theo, thái nhỏ rau củ.", vocabId: "trangtu91-9" },
      { word: "最後に", reading: "さいごに", meaning: "Cuối cùng", tip: "Đánh dấu bước cuối của một quy trình hoặc ý cuối của bài trình bày.", exampleBefore: "", exampleAfter: "、塩を少し入れます。", exampleVi: "Cuối cùng, cho vào một ít muối.", vocabId: "tangonew-2235" },
    ],
  },
  {
    title: "Bổ sung và nhấn mạnh",
    tip: "Cả bốn từ đều thêm ý. Hãy xem người nói chỉ bổ sung một lý do hay muốn làm nổi bật ý sau.",
    rows: [
      { word: "それに", meaning: "Thêm vào đó, hơn nữa", tip: "Thêm một ý hoặc lý do cùng hướng với ý trước. Dễ dùng trong hội thoại.", exampleBefore: "この店は安い。", exampleAfter: "、駅から近い。", exampleVi: "Quán này rẻ. Thêm vào đó, quán gần ga.", vocabId: "tangonew-2217" },
      { word: "そのうえ", reading: "その上", meaning: "Hơn nữa, đã vậy còn", tip: "Chồng thêm một đặc điểm hoặc tình huống lên điều vừa nói. Có thể dùng với cả điểm tốt lẫn điểm xấu.", exampleBefore: "部屋は狭い。", exampleAfter: "、日当たりも悪い。", exampleVi: "Phòng đã chật, lại còn thiếu ánh nắng.", vocabId: "mimikara-n3-876" },
      { word: "しかも", meaning: "Hơn nữa, lại còn", tip: "Làm nổi bật thông tin bổ sung, nhất là khi thông tin đó đáng chú ý hoặc bất ngờ.", exampleBefore: "このかばんは軽い。", exampleAfter: "、水にも強い。", exampleVi: "Chiếc túi này nhẹ, lại còn chống nước tốt.", vocabId: "tango-vocab-n2-1530-しかも" },
      { word: "おまけに", meaning: "Đã thế còn, thêm vào đó", tip: "Thêm một tình tiết như một điều phát sinh thêm. Sắc thái thiên về khẩu ngữ, có thể tốt hoặc xấu.", exampleBefore: "電車に乗り遅れた。", exampleAfter: "、雨まで降ってきた。", exampleVi: "Tôi lỡ tàu. Đã thế trời còn đổ mưa." },
    ],
  },
  {
    title: "Liệt kê và ghi chú thêm",
    tip: "Trong thông báo, なお thường dẫn một lưu ý cần đọc. ちなみに dẫn thông tin bên lề có liên quan.",
    rows: [
      { word: "および", reading: "及び", meaning: "Và, cùng với", tip: "Thường nối các danh từ hoặc mục liệt kê trong văn bản trang trọng.", exampleBefore: "氏名", exampleAfter: "住所を記入してください。", exampleVi: "Vui lòng điền họ tên và địa chỉ.", vocabId: "tangonew-1555" },
      { word: "また", meaning: "Ngoài ra, đồng thời", tip: "Khi đứng đầu câu và nối ý, また bổ sung thêm một thông tin. Trong ngữ cảnh khác, nó còn có nghĩa “lại”.", exampleBefore: "館内では飲食できません。", exampleAfter: "、撮影もできません。", exampleVi: "Trong tòa nhà không được ăn uống. Ngoài ra, cũng không được chụp ảnh.", vocabId: "mimikara-n3-877" },
      { word: "なお", meaning: "Xin lưu ý thêm, ngoài ra", tip: "Dùng để bổ sung lưu ý sau thông tin chính, thường gặp trong thông báo và email.", exampleBefore: "受付は午後5時までです。", exampleAfter: "、日曜日は休みです。", exampleVi: "Quầy tiếp nhận mở đến 5 giờ chiều. Xin lưu ý, Chủ nhật nghỉ.", vocabId: "tango-vocab-n2-1541-なお" },
      { word: "ちなみに", meaning: "Nhân tiện, xin nói thêm", tip: "Thêm thông tin bên lề có liên quan. Trong bài đọc, ý sau từ này thường là thông tin phụ.", exampleBefore: "明日は市立美術館に行きます。", exampleAfter: "、入館料は無料です。", exampleVi: "Ngày mai tôi đi bảo tàng mỹ thuật thành phố. Nhân tiện, vé vào cửa miễn phí.", vocabId: "tangonew-2220" },
    ],
  },
];
