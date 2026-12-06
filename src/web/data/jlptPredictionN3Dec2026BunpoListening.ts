export interface N3PredictionBunpoListeningItem {
  number: number;
  group: number;
  ja: string;
  vi: string;
  explanation: string;
  explanationReadings?: Readonly<Record<string, string>>;
  answer?: number;
  note?: string;
  answerNeedsVerification?: boolean;
}

// Transcribed from the four user-provided social-media screenshots. This is
// unofficial prediction material; obscured or missing question text is marked.
export const N3_DEC_2026_BUNPO: N3PredictionBunpoListeningItem[] = [
  { number: 1, group: 1, answer: 3, ja: "母は、私が電話をする（たびに）、「元気？」と聞いてくる。", vi: "Mỗi lần tôi gọi điện, mẹ đều hỏi: “Con khỏe không?”", explanation: "たびに nghĩa là mỗi khi; diễn tả việc mẹ lặp lại cùng một hành động mỗi lần tôi gọi." },
  { number: 2, group: 1, answer: 1, ja: "子どもが寝ている（あいだに）、掃除を済ませた。", vi: "Trong lúc con đang ngủ, tôi đã dọn dẹp xong.", explanation: "あいだに chỉ một việc xảy ra trong khoảng thời gian một trạng thái khác đang tiếp diễn." },
  { number: 3, group: 1, answer: 4, ja: "昼ご飯を食べた（ばかり）なのに、もうおなかがすいた。", vi: "Vừa mới ăn trưa xong mà tôi đã đói bụng rồi.", explanation: "Vたばかり diễn tả việc vừa mới xảy ra; なのに thể hiện sự trái với dự đoán." },
  { number: 4, group: 1, answer: 2, ja: "夏休みは、朝早く起きて勉強する（ように）している。", vi: "Trong kỳ nghỉ hè, tôi cố gắng dậy sớm học bài.", explanation: "ようにしている diễn tả việc cố gắng duy trì một thói quen hoặc hành động." },
  { number: 5, group: 1, answer: 1, ja: "駅で友達を待っていたら、（いつのまにか）三十分も過ぎていた。", vi: "Trong lúc chờ bạn ở ga, chẳng biết từ lúc nào đã trôi qua tận 30 phút.", explanation: "いつの間にか diễn tả sự thay đổi đã xảy ra mà người nói không để ý.", explanationReadings: { 間: "ま" } },
  { number: 6, group: 1, answer: 3, ja: "こちらの資料を（ご覧）ください。", vi: "Xin hãy xem tài liệu này.", explanation: "ご覧ください là cách nói kính trọng của 見てください, dùng khi đề nghị người nghe xem.", explanationReadings: { 見: "み" } },
  { number: 7, group: 1, answer: 4, ja: "山田は今、席を外…", vi: "Yamada hiện đang rời chỗ…", explanation: "席を外す nghĩa là tạm rời chỗ ngồi. Không đọc được phần ngữ pháp điền vào.", note: "Phần cuối câu bị lớp phủ che." },
  { number: 8, group: 1, answer: 2, ja: "どちらが勝っても（不思議ではない）。", vi: "Dù bên nào thắng cũng không có gì lạ.", explanation: "不思議ではない nghĩa là không có gì lạ. 勝っても nêu tình huống giả định nhượng bộ." },
  { number: 9, group: 1, answer: 1, ja: "彼ほどやさしい人は（いない）。", vi: "Không có ai tốt bụng bằng anh ấy.", explanation: "～ほど…いない dùng để nói không ai đạt đến mức độ của người được đem ra so sánh." },
  { number: 10, group: 1, answer: 4, ja: "まだ日本語が（上手とは言えない）。", vi: "Vẫn chưa thể nói là giỏi tiếng Nhật.", explanation: "上手とは言えない nghĩa là chưa thể gọi là giỏi." },
  { number: 11, group: 1, answer: 3, ja: "雨の日は、電車が遅れる（ことがある）。", vi: "Vào ngày mưa, đôi khi tàu điện bị trễ.", explanation: "ことがある diễn tả việc đôi khi xảy ra." },
  { number: 12, group: 1, answer: 2, ja: "野菜をもっと食べる（ように）言っている。", vi: "(Ai đó) bảo nên ăn nhiều rau hơn.", explanation: "ように言う dùng để truyền đạt lời dặn hoặc yêu cầu gián tiếp." },
  { number: 13, group: 1, answer: 1, ja: "今にも雨が（降りそうだ）。", vi: "Trời có vẻ sắp mưa ngay lúc này.", explanation: "今にも～そうだ diễn tả điều sắp xảy ra ngay tức khắc." },
  { number: 14, group: 2, answer: 2, ja: "姉は海外で働き始めてから、よく外国の友達と英語で話すようになった。", vi: "Từ khi bắt đầu làm việc ở nước ngoài, chị tôi đã thường xuyên nói tiếng Anh với bạn bè nước ngoài.", explanation: "～てから đặt mốc bắt đầu. ようになった diễn tả sự thay đổi dẫn đến một thói quen mới." },
  { number: 15, group: 2, answer: 2, ja: "この店のカレーは、一度食べたら、また食べたくなるほどおいしい。", vi: "Cà ri của quán này ngon đến mức ăn một lần rồi lại muốn ăn nữa.", explanation: "～たら diễn tả điều kiện; ～ほど nêu mức độ đến nỗi dẫn tới kết quả phía sau." },
  { number: 16, group: 2, answer: 3, ja: "駅まで今から走ったとしても、もう間に合わない。", vi: "Dù bây giờ có chạy đến ga thì cũng không kịp nữa.", explanation: "としても nghĩa là cho dù; 間に合わない nghĩa là không kịp." },
  { number: 17, group: 2, answer: 1, ja: "森さんはいつも周りの人のことを考えて行動する人だ。", vi: "Anh/chị Mori luôn là người suy nghĩ cho những người xung quanh rồi mới hành động.", explanation: "～人だ mô tả tính cách; 周りの人のことを考えて nghĩa là nghĩ đến những người xung quanh." },
  { number: 18, group: 2, answer: 4, ja: "…いつも好きな料理を作ってくれる。", vi: "… luôn nấu cho tôi món tôi thích.", explanation: "～てくれる diễn tả việc người khác làm cho mình hoặc phía mình.", note: "Chỉ đọc được phần cuối câu." },
  { number: 19, group: 3, answer: 2, ja: "（実は）、土をさわったこともなかったので、…", vi: "(Thực ra,) vì trước đây tôi còn chưa từng chạm vào đất, nên…", explanation: "実は là trạng từ mở đầu để nói sự thật hoặc bổ sung thông tin; phần sau câu bị cắt trong ảnh.", note: "Chỉ thấy mảnh câu, không đủ ngữ cảnh để khôi phục phần còn thiếu." },
  { number: 20, group: 3, answer: 3, ja: "（でも）、先生は、…", vi: "(Nhưng) thầy/cô giáo thì…", explanation: "でも ở đây có thể mở đầu ý tương phản. Nội dung tiếp theo không hiện trong ảnh.", note: "Câu bị cắt." },
  { number: 21, group: 3, answer: 1, ja: "作りながら（覚えていけばいい）ので、…", vi: "Vì cứ vừa làm vừa ghi nhớ là được, nên…", explanation: "ながら nối hai hành động đồng thời. ～ていけばいい nghĩa là cứ tiếp tục làm như vậy là được.", note: "Phần cuối câu không hiện trong ảnh." },
  { number: 22, group: 3, answer: 4, ja: "安心して作ることが（できました）。", vi: "Tôi đã có thể yên tâm làm.", explanation: "ことができる diễn tả khả năng. Dạng quá khứ できました nghĩa là đã có thể làm." },
];

export const N3_DEC_2026_LISTENING: N3PredictionBunpoListeningItem[] = [
  { number: 1, group: 1, answer: 2, ja: "搬入の時間を確認する", vi: "Xác nhận thời gian chuyển đồ vào.", explanation: "搬入 là chuyển hàng hoặc thiết bị vào nơi quy định. 確認する là xác nhận." },
  { number: 2, group: 1, answer: 4, ja: "", vi: "", explanation: "Chưa đọc rõ nội dung tiếng Nhật trong ảnh." },
  { number: 3, group: 1, answer: 1, ja: "", vi: "", explanation: "Chưa đọc rõ nội dung tiếng Nhật trong ảnh." },
  { number: 4, group: 1, answer: 3, ja: "ホテルを予約する", vi: "Đặt phòng khách sạn.", explanation: "予約する là đặt trước, ở đây là đặt phòng." },
  { number: 5, group: 1, answer: 2, ja: "用紙に名前と住所を書く", vi: "Viết tên và địa chỉ vào tờ mẫu.", explanation: "用紙 là tờ giấy hoặc biểu mẫu. に chỉ nơi viết thông tin." },
  { number: 6, group: 1, answer: 4, ja: "お弁当と水筒と絵の具", vi: "Cơm hộp, bình nước và màu vẽ.", explanation: "と nối các đồ vật trong danh sách. 絵の具 là màu dùng để vẽ." },
  { number: 1, group: 2, answer: 3, ja: "定期券を取りに戻ったから", vi: "Vì đã quay lại lấy vé tháng.", explanation: "Lựa chọn đưa ra lý do: quay lại để lấy vé tháng." },
  { number: 2, group: 2, answer: 1, ja: "焼きたてが買えるから", vi: "Vì có thể mua đồ vừa mới nướng xong.", explanation: "～たて chỉ việc vừa mới hoàn thành; から nêu lý do." },
  { number: 3, group: 2, answer: 4, ja: "日本の会社で働きたいから", vi: "Vì muốn làm việc tại công ty Nhật Bản.", explanation: "働きたい diễn tả mong muốn làm việc; から nêu lý do." },
  { number: 4, group: 2, answer: 2, ja: "部長に頼まれて資料の間違いを直したから", vi: "Vì được trưởng phòng nhờ sửa lỗi trong tài liệu.", explanation: "頼まれて là thể bị động của 頼む, nghĩa là được nhờ; から nêu lý do." },
  { number: 5, group: 2, answer: 3, ja: "色が気に入らなかったから", vi: "Vì không thích màu sắc đó.", explanation: "気に入らなかった là dạng quá khứ phủ định của 気に入る, nghĩa là không ưng ý." },
  { number: 6, group: 2, answer: 1, ja: "駅まで遠いから", vi: "Vì xa đến ga.", explanation: "まで chỉ điểm đến; 遠いから nêu lý do là khoảng cách xa." },
  { number: 1, group: 3, answer: 4, ja: "朝ごはんを食べることの大切さ", vi: "Tầm quan trọng của việc ăn sáng.", explanation: "こと danh từ hóa hành động 食べる; 大切さ là tầm quan trọng." },
  { number: 2, group: 3, answer: 2, ja: "集合場所と時間", vi: "Địa điểm và thời gian tập trung.", explanation: "集合場所 là địa điểm tập trung; と nối hai nội dung được nêu.", explanationReadings: { 集合場所: "しゅうごうばしょ" } },
  { number: 3, group: 3, answer: 1, ja: "スマートフォンの使いすぎを防ぐ方法", vi: "Cách ngăn việc sử dụng điện thoại thông minh quá nhiều.", explanation: "使いすぎ là dùng quá mức; 防ぐ方法 nghĩa là phương pháp ngăn chặn." },
  { number: 1, group: 4, answer: 3, ja: "こちらへどうぞ。", vi: "Xin mời đi lối này / mời vào đây.", explanation: "どうぞ là cách nói lịch sự để mời hoặc hướng dẫn người nghe." },
  { number: 2, group: 4, answer: 2, ja: "消しゴム、ちょっと借りてもいい？", vi: "Cho mình mượn cục tẩy một chút được không?", explanation: "Vてもいい？ dùng để xin phép làm việc gì đó." },
  { number: 3, group: 4, answer: 4, ja: "もう少し安くなりませんか。", vi: "Không thể rẻ hơn một chút nữa sao?", explanation: "もう少し nghĩa là thêm một chút; ～ませんか ở đây là cách hỏi/đề nghị lịch sự.", note: "Đáp án 4 vượt ngoài lựa chọn 1–3 thường thấy ở dạng này; cần kiểm tra key/ảnh gốc.", answerNeedsVerification: true },
  { number: 4, group: 4, answer: 1, ja: "締め切りを延ばして…", vi: "Gia hạn hạn chót…", explanation: "延ばす nghĩa là kéo dài/gia hạn; ảnh che phần cuối nên không thể giải thích trọn mẫu câu.", note: "Phần cuối câu bị lớp phủ che trong ảnh; không tự khôi phục.", answerNeedsVerification: false },
  { number: 1, group: 5, answer: 2, ja: "はい、いいですよ。", vi: "Vâng, được thôi.", explanation: "いいですよ chấp thuận lời nhờ hoặc đề nghị." },
  { number: 2, group: 5, answer: 4, ja: "いいえ、気にしないでください。", vi: "Không sao đâu, đừng bận tâm.", explanation: "気にしないでください là lời trấn an, bảo người nghe đừng lo.", note: "Đáp án 4 vượt ngoài lựa chọn 1–3 thường thấy ở dạng này; cần kiểm tra key/ảnh gốc.", answerNeedsVerification: true },
  { number: 3, group: 5, answer: 1, ja: "はい、どうぞ。", vi: "Vâng, xin mời / cứ tự nhiên.", explanation: "どうぞ dùng để cho phép hoặc mời người nghe làm việc vừa xin phép." },
  { number: 4, group: 5, answer: 3, ja: "はい、何ですか。", vi: "Vâng, có chuyện gì vậy?", explanation: "何ですか hỏi người gọi hoặc người lên tiếng muốn nói gì." },
  { number: 5, group: 5, answer: 2, ja: "気に入ってもらえてよかった。", vi: "Bạn thích nó thì tốt quá.", explanation: "気に入ってもらえて diễn tả việc người khác ưng ý; よかった thể hiện vui mừng." },
  { number: 6, group: 5, answer: 4, ja: "じゃあ、私のを貸しましょうか。", vi: "Vậy tôi cho bạn mượn cái của tôi nhé?", explanation: "貸しましょうか là lời đề nghị cho mượn.", note: "Đáp án 4 vượt ngoài lựa chọn 1–3 thường thấy ở dạng này; cần kiểm tra key/ảnh gốc.", answerNeedsVerification: true },
  { number: 7, group: 5, answer: 3, ja: "分かった。じゃあ、決まったら教えてね。", vi: "Hiểu rồi. Vậy khi quyết định xong thì báo mình nhé.", explanation: "決まったら nghĩa là khi đã quyết định xong. 教えてね là lời nhờ báo lại, nói theo cách thân mật." },
  { number: 8, group: 5, answer: 1, ja: "うん、全然平気。", vi: "Ừ, hoàn toàn không sao.", explanation: "全然平気 là cách đáp thân mật, nghĩa là hoàn toàn ổn/không vấn đề gì.", explanationReadings: { 全然平気: "ぜんぜんへいき" } },
  { number: 9, group: 5, answer: 2, ja: "間に合わなかったの？", vi: "Bạn đã không kịp à?", explanation: "間に合わなかった là dạng quá khứ phủ định của 間に合う; の？ hỏi xác nhận thân mật." },
];
