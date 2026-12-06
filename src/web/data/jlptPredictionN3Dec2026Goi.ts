export interface JlptPredictionGoiItem {
  number: number;
  group: number;
  ja: string;
  vi: string;
  explanation: string;
  answer?: number;
  note?: string;
}

// Transcribed from the four user-provided screenshots. These are social-media
// predictions, not an official JLPT paper or official answer key.
export const N3_DEC_2026_GOI: JlptPredictionGoiItem[] = [
  { number: 1, group: 1, ja: "あさい（浅い）", vi: "nông, cạn", explanation: "浅い đọc là あさい, nghĩa là nông hoặc cạn.", answer: 2 },
  { number: 2, group: 1, ja: "はなれて（離れて）", vi: "cách xa, tách rời", explanation: "離れて là dạng て của 離れる, nghĩa là rời xa hoặc cách ra.", answer: 3 },
  { number: 3, group: 1, ja: "ふくざつ（複雑）", vi: "phức tạp", explanation: "複雑 đọc là ふくざつ, nghĩa là phức tạp.", answer: 1 },
  { number: 4, group: 1, ja: "くらべる（比べる）", vi: "so sánh", explanation: "比べる đọc là くらべる, nghĩa là so sánh.", answer: 2 },
  { number: 5, group: 1, ja: "おどろく（驚く）", vi: "ngạc nhiên", explanation: "驚く đọc là おどろく, nghĩa là ngạc nhiên hoặc giật mình.", answer: 3 },
  { number: 6, group: 1, ja: "ふえる（増える）", vi: "tăng lên", explanation: "増える đọc là ふえる, diễn tả số lượng tăng lên.", answer: 1 },
  { number: 7, group: 1, ja: "いくつ（幾つ）", vi: "bao nhiêu, mấy", explanation: "幾つ đọc là いくつ, dùng để hỏi số lượng hoặc tuổi.", answer: 2 },
  { number: 8, group: 1, ja: "きまり（決まり）", vi: "quy định, luật lệ", explanation: "決まり đọc là きまり, chỉ quy định hoặc điều đã được quyết định.", answer: 2 },

  { number: 9, group: 2, ja: "関係（かんけい）", vi: "quan hệ, liên quan", explanation: "関係 đọc là かんけい, nghĩa là mối quan hệ hoặc sự liên quan.", answer: 2 },
  { number: 10, group: 2, ja: "距離（きょり）", vi: "khoảng cách", explanation: "距離 đọc là きょり, nghĩa là khoảng cách.", answer: 3 },
  { number: 11, group: 2, ja: "説明（せつめい）", vi: "giải thích", explanation: "説明 đọc là せつめい, nghĩa là sự giải thích hoặc thuyết minh.", answer: 1 },
  { number: 12, group: 2, ja: "努力（どりょく）", vi: "nỗ lực", explanation: "努力 đọc là どりょく, nghĩa là sự cố gắng hoặc nỗ lực.", answer: 2 },
  { number: 13, group: 2, ja: "重ねる（かさねる）", vi: "chồng lên, lặp lại", explanation: "重ねる đọc là かさねる, nghĩa là chồng các vật lên nhau hoặc lặp lại nhiều lần.", answer: 1 },
  { number: 14, group: 2, ja: "広がる（ひろがる）", vi: "lan rộng, mở rộng", explanation: "広がる đọc là ひろがる, diễn tả việc phạm vi hoặc mức độ lan rộng.", answer: 1 },

  { number: 15, group: 3, ja: "毎日の食事を作るのに苦労している。", vi: "Tôi vất vả khi chuẩn bị bữa ăn hằng ngày.", explanation: "苦労する nghĩa là gặp khó khăn hoặc vất vả khi làm việc gì.", answer: 4 },
  { number: 16, group: 3, ja: "このアパートの唯一の欠点だ。", vi: "Đó là khuyết điểm duy nhất của căn hộ này.", explanation: "欠点 nghĩa là khuyết điểm hoặc điểm bất lợi.", answer: 1 },
  { number: 17, group: 3, ja: "事故のため、高速道路が渋滞して、……", vi: "Vì tai nạn, đường cao tốc bị ùn tắc nên…", explanation: "渋滞する nghĩa là giao thông ùn tắc.", answer: 2 },
  { number: 18, group: 3, ja: "人気があるので、予約が必要です。", vi: "Vì được ưa chuộng nên cần đặt chỗ trước.", explanation: "必要 nghĩa là cần thiết.", answer: 3 },
  { number: 19, group: 3, ja: "昨日見た映画が感動的で、……", vi: "Bộ phim xem hôm qua rất cảm động nên…", explanation: "感動的 nghĩa là gây xúc động.", answer: 2 },
  { number: 20, group: 3, ja: "説明が難しくて、よく理解できなかった。", vi: "Phần giải thích khó nên tôi không hiểu rõ.", explanation: "理解する nghĩa là hiểu hoặc nắm được nội dung.", answer: 4 },
  { number: 21, group: 3, ja: "前の電話から写真を移した。", vi: "Tôi đã chuyển ảnh từ chiếc điện thoại cũ.", explanation: "移す nghĩa là chuyển vật hoặc dữ liệu sang nơi khác.", answer: 3 },
  { number: 22, group: 3, ja: "熱があって、ふらふらして立っていられない。", vi: "Tôi bị sốt, choáng váng đến mức không thể đứng vững.", explanation: "ふらふら diễn tả trạng thái loạng choạng hoặc choáng váng.", answer: 1 },
  { number: 23, group: 3, ja: "……スケジュールを、メールで送ります。", vi: "… sẽ gửi lịch trình qua email.", explanation: "Ảnh chỉ đọc được phần cuối câu có スケジュール và メールで送ります. Chưa đủ ngữ cảnh để dịch hoặc giải thích chính xác.", answer: 2, note: "Câu bị che một phần trong ảnh." },
  { number: 24, group: 3, ja: "……音が聞こえる。", vi: "… có thể nghe thấy âm thanh.", explanation: "Ảnh bị che phần lớn câu nên chưa xác định được từ đang kiểm tra.", answer: 4, note: "Câu bị che một phần trong ảnh." },
  { number: 25, group: 3, ja: "……てしまった。", vi: "… đã lỡ làm / đã làm mất rồi.", explanation: "Chỉ thấy rõ phần cuối ～てしまった, thường diễn tả việc đã làm xong hoặc hậu quả ngoài ý muốn. Phần từ được hỏi chưa đọc rõ.", answer: 3, note: "Cần ảnh rõ hơn để chép đúng câu." },

  { number: 26, group: 4, ja: "ほぼ ＝ だいたい", vi: "gần như, hầu như", explanation: "ほぼ và だいたい đều có thể diễn tả mức độ gần đúng hoặc gần như hoàn toàn.", answer: 3 },
  { number: 27, group: 4, ja: "おとなしい ＝ 静かで、あまり話さない", vi: "hiền, trầm tính, ít nói", explanation: "Trong ngữ cảnh mô tả tính cách, おとなしい nghĩa là hiền hoặc trầm tính, ít nói.", answer: 1 },
  { number: 28, group: 4, ja: "さっき ＝ 少し前", vi: "vừa nãy, cách đây một lúc", explanation: "さっき là cách nói thân mật chỉ thời điểm vừa mới xảy ra.", answer: 4 },
  { number: 29, group: 4, ja: "報告する ＝ 知らせる", vi: "báo cáo, thông báo", explanation: "報告する là báo cáo hoặc cho biết một sự việc.", answer: 2 },
  { number: 30, group: 4, ja: "あわてて ＝ 急いで", vi: "vội vàng, cuống quýt", explanation: "あわてて diễn tả hành động vội vàng do bất ngờ hoặc mất bình tĩnh.", answer: 3 },

  { number: 31, group: 5, ja: "台風のため、運動会は来週に延期された。", vi: "Vì bão, hội thao được hoãn sang tuần sau.", explanation: "延期する nghĩa là hoãn một sự kiện sang thời điểm muộn hơn.", answer: 2 },
  { number: 32, group: 5, ja: "このカメラは軽くて便利だが、写真が暗いという欠点がある。", vi: "Máy ảnh này nhẹ và tiện, nhưng có nhược điểm là ảnh chụp bị tối.", explanation: "欠点 được dùng để nêu một điểm bất lợi của máy ảnh.", answer: 4 },
  { number: 33, group: 5, ja: "旅行の荷物をスーツケースに詰めた。", vi: "Tôi đã xếp hành lý chuyến đi vào va li.", explanation: "詰める nghĩa là xếp hoặc nhồi đồ vào một vật chứa.", answer: 1 },
  { number: 34, group: 5, ja: "図書館の規則で、館内では飲み物は禁止されている。", vi: "Theo quy định thư viện, đồ uống bị cấm trong tòa nhà.", explanation: "規則 nghĩa là quy tắc hoặc quy định.", answer: 3 },
  { number: 35, group: 5, ja: "出かける前に、鍵をかけたかもう一度確認した。", vi: "Trước khi ra ngoài, tôi kiểm tra lại xem đã khóa cửa chưa.", explanation: "確認する nghĩa là xác nhận hoặc kiểm tra lại để chắc chắn.", answer: 2 },
];
