import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "src/data");
const sourceFiles = [
  "bunpo-400-mau-thong-dung.json",
  "bunpo-shinkanzen.json",
  "bunpo-try-n3.json",
  "bunpo-n3-jlpt-da-ra.json",
  "bunpo-n3-theo-chuong.json",
];

// Index order follows the source book lesson pattern lists. Null entries are
// intentional new N2 explanations/examples; other entries reuse reviewed app cards.
const mimi = {
  "mimi-kara-n2-01": ["bunpo-400-337", "bunpo-400-303", "bunpo-400-356", "bunpo-400-355", "bunpo-400-290", "bunpo-400-338", "bunpo-400-347", "bunpo-400-263", "bunpo-400-189", "bunpo-400-265", "bunpo-400-306", null],
  "mimi-kara-n2-02": ["bunpo-400-323", "bunpo-400-214", "bunpo-400-291", "bunpo-400-138", "bunpo-400-314", "bunpo-400-274", "bunpo-400-270", "bunpo-400-267", "bunpo-400-223", "bunpo-400-341", ["bunpo-tryn3-66", "bunpo-400-297"]],
  "mimi-kara-n2-03": ["bunpo-400-329", "bunpo-400-311", "bunpo-400-307", "bunpo-shinkanzen-10", "bunpo-400-301", "bunpo-400-276", null, "bunpo-400-357", "bunpo-400-269", "bunpo-400-312", "bunpo-400-271", "bunpo-400-282", "bunpo-shinkanzen-90"],
  "mimi-kara-n2-04": ["bunpo-tryn3-61", "bunpo-tryn3-68", "bunpo-400-318", "bunpo-400-208", null, "bunpo-400-332", "bunpo-400-319", "bunpo-400-160", "bunpo-400-126", "bunpo-400-280", "bunpo-400-289", "bunpo-400-300"],
  "mimi-kara-n2-05": ["bunpo-400-245", "bunpo-400-244", "bunpo-400-320", "bunpo-jlpt-71", "bunpo-400-279", "bunpo-tryn3-55", "bunpo-400-354", "bunpo-400-281", null, "bunpo-400-305", "bunpo-400-111", null],
  "mimi-kara-n2-06": ["bunpo-400-132", "bunpo-400-162", "bunpo-400-350", "bunpo-400-296", null, "bunpo-400-294", "bunpo-400-284", "bunpo-400-310", "bunpo-400-304", "bunpo-400-313", null, null],
  "mimi-kara-n2-07": [["bunpo-400-328", "bunpo-400-339"], "bunpo-400-343", "bunpo-400-123", "bunpo-400-261", "bunpo-400-248", "bunpo-400-247", "bunpo-400-352", null, "bunpo-400-316", "bunpo-400-308", "bunpo-400-326", "bunpo-400-253", "bunpo-400-273", null],
  "mimi-kara-n2-08": [["bunpo-400-258", "bunpo-400-259", "bunpo-400-257"], "bunpo-400-260", null, "bunpo-400-224", null, "bunpo-400-268", null, "bunpo-400-278", "bunpo-400-358", "bunpo-400-262", "bunpo-400-333", "bunpo-400-344"],
  "mimi-kara-n2-09": [null, null, null, "bunpo-400-152", "bunpo-400-254", "bunpo-400-277", "bunpo-400-334", null, null, null, "bunpo-400-249", "bunpo-400-336"],
};

const shin = {
  "shin-kanzen-n2-p1-01": ["bunpo-400-243", "bunpo-400-244", "bunpo-400-245", "bunpo-400-246", "bunpo-400-247", "bunpo-400-248"],
  "shin-kanzen-n2-p1-02": ["bunpo-tryn3-58", "bunpo-shinkanzen-1", "bunpo-400-189", null, "bunpo-400-249", "bunpo-400-250", "bunpo-400-251"],
  "shin-kanzen-n2-p1-03": [null, "bunpo-400-252", null, "bunpo-chuong2-9", "bunpo-shinkanzen-2"],
  "shin-kanzen-n2-p1-04": ["bunpo-400-231", "bunpo-400-254", "bunpo-jlpt-74", "bunpo-400-237", "bunpo-400-255", "bunpo-400-256"],
  "shin-kanzen-n2-p1-05": ["bunpo-400-257", "bunpo-400-258", "bunpo-400-259", "bunpo-400-260"],
  "shin-kanzen-n2-p1-06": ["bunpo-400-261", "bunpo-400-262", "bunpo-400-263", "bunpo-400-264", "bunpo-400-265"],
  "shin-kanzen-n2-p1-07": ["bunpo-400-266", "bunpo-400-267", "bunpo-400-268", "bunpo-jlpt-44", "bunpo-400-269"],
  "shin-kanzen-n2-p1-08": ["bunpo-400-239", "bunpo-400-239", "bunpo-400-270", "bunpo-400-271", null],
  "shin-kanzen-n2-p1-09": ["bunpo-400-233", "bunpo-400-234", "bunpo-400-272", "bunpo-400-273", "bunpo-400-274", "bunpo-400-275"],
  "shin-kanzen-n2-p1-10": ["bunpo-400-276", "bunpo-400-277", "bunpo-400-278", "bunpo-shinkanzen-84"],
  "shin-kanzen-n2-p1-11": ["bunpo-400-279", "bunpo-400-280", "bunpo-400-281"],
  "shin-kanzen-n2-p1-12": ["bunpo-400-182", "bunpo-400-284", "bunpo-400-285", "bunpo-400-183", null],
  "shin-kanzen-n2-p1-13": ["bunpo-400-286", "bunpo-400-224", "bunpo-400-287", "bunpo-400-288"],
  "shin-kanzen-n2-p1-14": ["bunpo-400-289", "bunpo-400-290", "bunpo-400-291", "bunpo-400-292", "bunpo-400-225", "bunpo-400-240"],
  "shin-kanzen-n2-p1-15": ["bunpo-400-293", "bunpo-400-294", "bunpo-400-295", "bunpo-400-296", "bunpo-400-297", "bunpo-400-298"],
  "shin-kanzen-n2-p1-16": ["bunpo-400-299", "bunpo-400-300", "bunpo-shinkanzen-14", "bunpo-400-301", "bunpo-400-302"],
  "shin-kanzen-n2-p1-17": ["bunpo-400-303", "bunpo-400-304", "bunpo-400-305", "bunpo-400-306", "bunpo-400-307"],
  "shin-kanzen-n2-p1-18": ["bunpo-400-307", "bunpo-400-184", "bunpo-400-308", "bunpo-400-309", "bunpo-400-310", "bunpo-400-311"],
  "shin-kanzen-n2-p1-19": ["bunpo-400-312", "bunpo-400-313", "bunpo-400-314", "bunpo-400-315", "bunpo-400-316", "bunpo-400-317"],
  "shin-kanzen-n2-p1-20": ["bunpo-400-318", "bunpo-400-319", "bunpo-400-320", "bunpo-400-321", "bunpo-400-322", "bunpo-400-323"],
  "shin-kanzen-n2-p1-21": ["bunpo-shinkanzen-7", "bunpo-400-322", "bunpo-400-323", null, "bunpo-jlpt-80", "bunpo-400-324"],
  "shin-kanzen-n2-p1-22": ["bunpo-400-325", "bunpo-400-326", "bunpo-400-327", "bunpo-400-328", ["bunpo-400-232", "bunpo-400-329"], "bunpo-400-330"],
  "shin-kanzen-n2-p1-23": ["bunpo-400-330", "bunpo-400-331", "bunpo-400-332", "bunpo-400-333", "bunpo-400-334", "bunpo-400-335", "bunpo-400-160"],
  "shin-kanzen-n2-p1-24": ["bunpo-400-336", "bunpo-400-337", "bunpo-400-338", "bunpo-400-173", "bunpo-400-339", "bunpo-400-340"],
  "shin-kanzen-n2-p1-25": ["bunpo-400-341", "bunpo-400-342", "bunpo-400-343", "bunpo-400-185", "bunpo-400-344"],
  "shin-kanzen-n2-p1-26": ["bunpo-400-345", "bunpo-400-346", "bunpo-400-347", "bunpo-400-348", "bunpo-400-349", "bunpo-400-350"],
};

// The last two Shin Kanzen parts teach sentence/text-level grammar skills. They
// link to nearby app cards for examples and quizzes instead of inventing pattern cards.
const moduleRefs = {
  "shin-kanzen-n2-p2-01": ["bunpo-shinkanzen-62", "bunpo-shinkanzen-63"],
  "shin-kanzen-n2-p2-02": ["bunpo-shinkanzen-76", "bunpo-shinkanzen-77", "bunpo-shinkanzen-78", "bunpo-shinkanzen-79"],
  "shin-kanzen-n2-p2-03": ["bunpo-400-296", "bunpo-400-338", "bunpo-400-343", "bunpo-400-344"],
  "shin-kanzen-n2-p3-01": ["bunpo-shinkanzen-91"],
  "shin-kanzen-n2-p3-02": ["bunpo-shinkanzen-92"],
  "shin-kanzen-n2-p3-03": ["bunpo-400-35", "bunpo-400-140"],
  "shin-kanzen-n2-p3-04": ["bunpo-shinkanzen-93"],
  "shin-kanzen-n2-p3-05": ["bunpo-chuong3-7", "bunpo-chuong3-6"],
  "shin-kanzen-n2-p3-06": ["bunpo-shinkanzen-94", "bunpo-shinkanzen-95", "bunpo-shinkanzen-96"],
  "shin-kanzen-n2-p3-07": ["bunpo-shinkanzen-97"],
  "shin-kanzen-n2-p3-08": ["bunpo-shinkanzen-98"],
  "shin-kanzen-n2-p3-09": ["bunpo-shinkanzen-99"],
  "shin-kanzen-n2-p3-10": ["bunpo-shinkanzen-100", "bunpo-shinkanzen-101", "bunpo-shinkanzen-102", "bunpo-shinkanzen-103", "bunpo-shinkanzen-104", "bunpo-shinkanzen-105", "bunpo-shinkanzen-106", "bunpo-shinkanzen-107"],
  "shin-kanzen-n2-p3-11": ["bunpo-shinkanzen-103"],
  "shin-kanzen-n2-p3-12": ["bunpo-shinkanzen-108"],
};

const moduleNotes = {
  "shin-kanzen-n2-p2-01": "Khi sắp xếp câu, hãy tìm cụm cố định trước (ví dụ: trợ từ đi với động từ, mẫu nhượng bộ), rồi kiểm tra chủ ngữ, thời và quan hệ nguyên nhân-kết quả. Đọc cả câu sau khi ghép để loại trừ vị trí chỉ đúng cục bộ.",
  "shin-kanzen-n2-p2-02": "Mệnh đề bổ nghĩa đứng trước danh từ. Xác định danh từ trung tâm trước, rồi tìm động từ/tính từ mô tả nó; giữ nguyên thể và kiểm tra trợ từ cùng chủ thể trong mệnh đề.",
  "shin-kanzen-n2-p2-03": "Đừng chỉ tìm từ ない. Xét mẫu phủ định đầy đủ và sắc thái của cả cấu trúc: điều kiện bắt buộc, không thể làm, không cần làm hay phủ định đánh giá.",
  "shin-kanzen-n2-p3-01": "Tìm cặp mở đầu-kết thúc tương ứng về cấu trúc và ý nghĩa. Kiểm tra chủ thể, kính ngữ, thể câu và kết hợp từ; một nửa câu đúng ngữ pháp riêng lẻ vẫn có thể không khớp với nửa còn lại.",
  "shin-kanzen-n2-p3-02": "Theo dõi mốc thời gian và thứ tự sự kiện xuyên suốt đoạn. Không đổi quá khứ/hiện tại nếu mạch kể không chuyển; phân biệt sự thật, thói quen và dự định.",
  "shin-kanzen-n2-p3-03": "Đọc điều kiện cùng mệnh đề kết quả. Phân biệt điều kiện chung với điều kiện giả định, điều kiện bất lợi và điều kiện mang nghĩa ‘hễ… thì…’.",
  "shin-kanzen-n2-p3-04": "Giữ nhất quán góc nhìn khi chọn tự động từ và tha động từ: vật tự thay đổi hay có người tác động lên vật. Đối chiếu trợ từ が／を và chủ thể trong các câu liền kề.",
  "shin-kanzen-n2-p3-05": "てくる thường hướng diễn tiến về hiện tại/người nói; ていく thường hướng ra tương lai hoặc rời xa điểm nhìn. Dùng mốc thời gian và góc nhìn của đoạn để chọn.",
  "shin-kanzen-n2-p3-06": "Với bị động, sai khiến và sai khiến-bị động, xác định ai thực hiện hành động, ai chịu tác động và ai cho phép/bắt buộc. Sau đó kiểm tra trợ từ に／を.",
  "shin-kanzen-n2-p3-07": "Các mẫu cho-nhận phụ thuộc vào hướng lợi ích và vị trí người nói: ai làm giúp ai, ai nhận lợi ích, và hành động nhìn từ phía trong hay ngoài nhóm.",
  "shin-kanzen-n2-p3-08": "こ thường gần người nói, そ gần người nghe hoặc điều vừa được nhắc, あ xa cả hai hoặc là điều hai bên cùng biết. Theo dấu vật/ý được nhắc trước đó.",
  "shin-kanzen-n2-p3-09": "は đặt chủ đề hoặc đối chiếu; が thường đánh dấu chủ thể mới, thông tin trọng tâm hoặc phần được mô tả. Đọc cả câu trước-sau để nhận ra thông tin đã biết/mới.",
  "shin-kanzen-n2-p3-10": "Xác định quan hệ giữa hai câu trước khi chọn từ nối: bổ sung, đối lập, nguyên nhân-kết quả, chuyển ý hay kết luận. Kiểm tra hướng lập luận của cả đoạn.",
  "shin-kanzen-n2-p3-11": "Theo dõi danh từ/ý được lược bỏ, từ được lặp lại và cách diễn đạt lại. Chọn phương án giữ đúng đối tượng tham chiếu và không thêm thông tin mới.",
  "shin-kanzen-n2-p3-12": "Giữ nhất quán giữa văn viết/lịch sự và văn thường, giữa thể です・ます và thể thường, cũng như giọng khách quan và thân mật trong toàn đoạn.",
};

const manualContent = [
  [/〜上(?:\(で\)|で)/u, "Trong phạm vi…; xét về phương diện…", "Dùng để giới hạn phạm vi đánh giá hoặc hành động theo một lĩnh vực/điều kiện đã nêu. Phân biệt với 〜た上で ‘sau khi làm xong’." , "N＋の上（で）は", "安全の上で問題がないか、もう一度確認してください。", "Hãy kiểm tra lại xem có vấn đề gì về mặt an toàn không."],
  [/〜の\/(?:もの)やら/u, "Không biết…; tự hỏi…", "Biểu thị người nói không rõ hoặc băn khoăn về một việc/sự vật; thường đi với từ nghi vấn và sắc thái tự hỏi." , "疑問詞＋の／ものやら", "彼がどこで道を間違えたものやら、見当がつかない。", "Tôi không đoán được anh ấy đã rẽ nhầm ở đâu."],
  [/〜なんて\/とは/u, "Thật không ngờ…; đến mức…", "Đưa ra sự việc khiến người nói ngạc nhiên, bất ngờ hoặc đánh giá mạnh; とは thường trang trọng hơn なんて." , "普通形＋なんて／とは", "彼が一人で全部準備したとは、思わなかった。", "Tôi không ngờ anh ấy tự chuẩn bị tất cả một mình."],
  [/〜ぬく/u, "Làm đến cùng; kiên trì làm hết", "Gắn với động từ ます bỏ ます, nhấn mạnh hoàn thành hành động dù tốn sức hoặc gặp khó khăn." , "Vます bỏ ます＋ぬく", "迷ったが、最後まで自分の考えを伝えぬいた。", "Dù đã phân vân, tôi vẫn kiên trì trình bày suy nghĩ đến cuối."],
  [/〜たところで/u, "Dù có… thì cũng (không thay đổi kết quả)", "Nêu một giả định nhưng kết quả sau đó không có ích hoặc không thay đổi; thường đi với phủ định/đánh giá tiêu cực." , "Vた＋ところで", "今から急いだところで、最終電車には間に合わない。", "Dù bây giờ có vội thì cũng không kịp chuyến tàu cuối."],
  [/〜というもの(?:だ\/というもの)?(?:ではない|でもない)/u, "Đúng là…; không có nghĩa là cứ… thì…", "というものだ đưa ra nhận định/đánh giá; というものではない／でもない phủ nhận cách khái quát tuyệt đối. Chọn nghĩa theo vế kết thúc." , "普通形＋というものだ／というものではない", "便利だからといって、使いすぎていいというものではない。", "Dù tiện cũng không có nghĩa là dùng quá mức thì được."],
  [/〜だけあって/u, "Quả đúng là…; đúng như mong đợi", "Dùng khi kết quả phù hợp với danh tiếng, kinh nghiệm hoặc điều kiện nổi bật của đối tượng." , "普通形／N＋だけあって", "よく練習しただけあって、発表は落ち着いていた。", "Quả đúng là đã luyện tập kỹ nên phần thuyết trình rất bình tĩnh."],
  [/〜上$/u, "Về mặt…; xét trên phương diện…", "Đặt danh từ lĩnh vực trước 上 để giới hạn phạm vi nhìn nhận. Không mang nghĩa trình tự ‘sau khi’ như Vた上で." , "N＋上（は／も）", "規則の上では、ここに車を止められない。", "Theo quy định thì không thể đỗ xe ở đây."],
  [/〜ずにすむ/u, "Không cần phải…; tránh được việc…", "Diễn tả kết quả không phải làm điều không mong muốn; động từ ở dạng ない bỏ ない＋ずにすむ (する→せずにすむ)." , "Vない bỏ ない＋ずにすむ", "予約しておいたので、長く待たずにすんだ。", "Vì đã đặt trước nên tôi không phải chờ lâu."],
  [/〜次第だ/u, "Tùy thuộc vào…; kết quả do… quyết định", "Nêu yếu tố quyết định kết quả. Đừng nhầm với Vます＋次第 ‘ngay sau khi’." , "N／疑問詞＋か＋次第だ", "成功するかどうかは、準備次第だ。", "Thành công hay không phụ thuộc vào sự chuẩn bị."],
  [/〜見えて/u, "Trông có vẻ…; nhìn bề ngoài tưởng…", "Dựa vào vẻ ngoài để phỏng đoán; ngữ cảnh có thể tiếp nối bằng sự thật trái với vẻ bề ngoài." , "N／普通形＋と見えて", "彼は疲れていると見えて、会議中に何度もあくびをした。", "Trông có vẻ mệt nên anh ấy ngáp nhiều lần trong cuộc họp."],
  [/〜といっても/u, "Nói là… nhưng thực ra…", "Thừa nhận cách gọi/đánh giá ở vế trước rồi giới hạn hoặc điều chỉnh mức độ thực tế ở vế sau." , "普通形／N＋といっても", "料理ができるといっても、簡単なものだけです。", "Nói là biết nấu ăn nhưng tôi chỉ làm được món đơn giản."],
  [/〜か$/u, "Lẽ nào… đâu; chắc chắn không…", "Câu hỏi tu từ thể hiện phủ định hoặc nghi ngờ mạnh; thường dựa vào ngữ cảnh và giọng điệu để hiểu là không thể/không đúng." , "普通形＋か", "こんな短い時間で全部覚えられるか。", "Trong thời gian ngắn thế này thì làm sao nhớ hết được."],
  [/〜ては.*ては/u, "Cứ… rồi lại…", "Lặp hai hành động/trạng thái nối tiếp nhau, thường thể hiện chu trình lặp lại hoặc chưa giải quyết dứt điểm." , "Vては＋Vては", "書いては消し、書いては消して、ようやく文が完成した。", "Tôi viết rồi xóa, viết rồi xóa, cuối cùng cũng hoàn thành câu."],
  [/〜矢先/u, "Đúng lúc vừa định… thì…", "Chỉ thời điểm ngay trước/sát khi một sự việc xảy ra; thường một sự việc bất ngờ xen vào." , "Vる／Vようとした＋矢先（に）", "出かけようとした矢先に、雨が降り始めた。", "Đúng lúc tôi định ra ngoài thì trời bắt đầu mưa."],
  [/〜にとどまらず/u, "Không chỉ giới hạn ở… mà còn…", "Nhấn mạnh phạm vi vượt khỏi mức/danh mục đã nêu và mở rộng sang phần tiếp theo." , "N＋にとどまらず", "この活動は市内にとどまらず、全国に広がっている。", "Hoạt động này không chỉ giới hạn trong thành phố mà đang lan rộng cả nước."],
  [/〜\(よ\)うにも〜ない/u, "Muốn… cũng không thể…", "Nêu ý định nhưng hoàn cảnh/phương tiện khiến hành động không thể thực hiện; thường dùng cùng một động từ ở hai vế." , "Vようにも＋Vない", "鍵をなくして、家に入ろうにも入れなかった。", "Tôi mất chìa khóa nên muốn vào nhà cũng không vào được."],
  [/〜を踏まえて/u, "Dựa trên…; cân nhắc… rồi", "Lấy dữ kiện, kinh nghiệm hoặc kết quả đã có làm căn cứ cho quyết định/hành động tiếp theo." , "N＋を踏まえて", "利用者の意見を踏まえて、案内方法を変更した。", "Dựa trên ý kiến người dùng, chúng tôi đã thay đổi cách hướng dẫn."],
  [/〜は.*にかかっている/u, "… phụ thuộc vào…", "Nhấn mạnh kết quả được quyết định bởi yếu tố đứng sau に; thường dùng trong văn viết hoặc phát biểu nhấn mạnh." , "NはN／疑問詞＋かにかかっている", "計画が成功するかは、全員の協力にかかっている。", "Kế hoạch thành công hay không phụ thuộc vào sự hợp tác của mọi người."],
  [/〜\(よ\)うとする/u, "Sắp…; cố gắng…", "Tùy ngữ cảnh: diễn tả hành động sắp xảy ra hoặc chủ thể thử/cố làm điều gì." , "Vよう＋とする", "駅に着こうとしたとき、電車が出発した。", "Đúng lúc tôi sắp đến ga thì tàu khởi hành."],
  [/〜一方だ/u, "Càng ngày càng…; cứ tiếp tục theo một chiều hướng", "Gắn với động từ thể từ điển để diễn tả xu hướng chỉ tăng/giảm hoặc biến đổi theo một chiều, thường kéo dài." , "Vる＋一方だ", "この町では、人口が減る一方だ。", "Ở thị trấn này, dân số ngày càng giảm."],
  [/〜といったら$/u, "Nói đến… thì…; … thì thật là…", "Dùng để nêu chủ đề gợi liên tưởng hoặc nhấn mạnh cảm xúc/đánh giá về chủ đề đó." , "N＋といったら", "この店のケーキのおいしさといったら、忘れられない。", "Nói đến bánh của cửa hàng này thì ngon đến mức không thể quên."],
  [/〜\(よ\)うではないか/u, "Chúng ta hãy…; cùng… nhé", "Lời kêu gọi hoặc đề xuất mạnh, thường dùng trong phát biểu/hội họp; thân mật hơn có thể dùng 〜ようじゃないか." , "Vよう＋ではないか", "みんなで力を合わせて、問題を解決しようではないか。", "Chúng ta hãy cùng chung sức giải quyết vấn đề."],
  [/〜次第$/u, "Ngay sau khi…", "Diễn tả sẽ làm việc ở vế sau ngay khi vế trước hoàn tất; thường dùng trong thông báo/lối nói trang trọng." , "Vます bỏ ます＋次第", "詳細が分かり次第、皆さんにお知らせします。", "Ngay khi biết chi tiết, tôi sẽ thông báo cho mọi người."],
  [/〜てはじめて/u, "Chỉ sau khi… mới…", "Biểu thị chỉ khi trải qua việc trước thì mới nhận ra/đạt được điều ở vế sau." , "Vて＋はじめて", "一人で暮らしてはじめて、家族のありがたさが分かった。", "Chỉ sau khi sống một mình tôi mới hiểu sự quý giá của gia đình."],
  [/〜向けだ/u, "Dành cho…; hướng tới…", "Nêu đối tượng/người dùng được sản phẩm, dịch vụ hoặc nội dung thiết kế hướng tới." , "N＋向け（だ／のN）", "この講座は、初めて日本語を学ぶ人向けです。", "Khóa học này dành cho người lần đầu học tiếng Nhật."],
  [/〜として〜ない/u, "Không có lấy một…; chẳng… nào", "Dùng với từ chỉ số lượng/danh từ để nhấn mạnh hoàn toàn không có đối tượng hoặc trường hợp nào." , "N＋として＋（mệnh đề phủ định）", "説明を聞いたが、一つとして理解できなかった。", "Tôi đã nghe giải thích nhưng không hiểu nổi lấy một điều."],
];

function normalizePattern(value) {
  return value.normalize("NFKC").replace(/[〜～~]/gu, "〜").replace(/\s+/gu, "").trim();
}

const sourceById = new Map();
for (const file of sourceFiles) {
  const dataset = JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));
  for (const point of dataset.grammarPoints ?? []) sourceById.set(point.id, point);
}

const lessonsPath = path.join(dataDir, "bunpo-n2-book-lessons.json");
const catalog = JSON.parse(fs.readFileSync(lessonsPath, "utf8"));
const imported = [];
const warnings = [];

function manualPoint(bookId, lesson, pattern, index, pointId) {
  const normalized = normalizePattern(pattern);
  const candidates = manualContent.filter(([re]) => re.test(normalized));
  const content = candidates[0];
  if (!content) {
    warnings.push(`No original explanation template: ${lesson.id} #${index + 1} ${pattern}`);
    return {
      id: pointId, level: "N2", pattern, meaningVi: "Cần bổ sung giải thích ngữ pháp.",
      usage: "Mẫu này cần được kiểm tra theo ngữ cảnh bài học trước khi hoàn thiện.",
      example: "この表現の使い方を、例文で確認しましょう。", exampleVi: "Hãy kiểm tra cách dùng mẫu này qua câu ví dụ.", sources: [bookId],
    };
  }
  return {
    id: pointId, level: "N2", pattern,
    meaningVi: content[1], usage: content[2], formula: content[3],
    example: content[4], exampleVi: content[5], sources: [bookId],
    moreExamples: [],
  };
}

function addLessonCards(book, lesson, mapping) {
  const linked = [];
  const references = mapping ?? [];
  for (let index = 0; index < lesson.patterns.length; index += 1) {
    const ref = references[index];
    const ids = ref == null ? [] : Array.isArray(ref) ? ref : [ref];
    if (ids.length === 0) {
      const id = `${book.id}__${lesson.id}__${String(index + 1).padStart(2, "0")}`;
      imported.push(manualPoint(book.id, lesson, lesson.patterns[index], index, id));
      linked.push(id);
      continue;
    }
    for (const sourceId of ids) {
      const source = sourceById.get(sourceId);
      if (!source) {
        warnings.push(`Missing source card ${sourceId} for ${lesson.id} #${index + 1}`);
        continue;
      }
      linked.push(sourceId);
    }
  }
  return linked;
}

for (const book of catalog.books) {
  const map = book.id === "mimi-kara-n2" ? mimi : shin;
  for (const lesson of book.lessons) {
    if (lesson.patterns.length) {
      lesson.grammarIds = addLessonCards(book, lesson, map[lesson.id]);
      continue;
    }
    const refs = moduleRefs[lesson.id] ?? [];
    lesson.grammarIds = [];
    for (const [index, sourceId] of refs.entries()) {
      const source = sourceById.get(sourceId);
      if (!source) {
        warnings.push(`Missing module source card ${sourceId} for ${lesson.id}`);
        continue;
      }
      const id = `${book.id}__${lesson.id}__ref-${String(index + 1).padStart(2, "0")}`;
      lesson.grammarIds.push(sourceId);
    }
    if (moduleNotes[lesson.id]) lesson.studyNote = moduleNotes[lesson.id];
  }
}

fs.writeFileSync(lessonsPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(dataDir, "bunpo-n2-book-imports.json"), `${JSON.stringify({ grammarPoints: imported }, null, 2)}\n`, "utf8");
const totals = catalog.books.map((book) => `${book.shortLabel}: ${book.lessons.length} bài, ${book.lessons.reduce((sum, lesson) => sum + (lesson.grammarIds?.length ?? 0), 0)} liên kết`).join("\n");
console.log(`${totals}\nNew original cards: ${imported.length}`);
if (warnings.length) console.error(`Warnings (${warnings.length}):\n${warnings.join("\n")}`);
