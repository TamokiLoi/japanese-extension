// Each row selects one sense to contrast with the other words in its group.
export const ONOMATOPOEIA_REVIEW_GROUPS = [
  { title: "Hồi hộp và lo lắng", rows: [
    { id: "tulay-12", meaning: "Tim đập thình thịch", example: "発表の前は胸がどきどきした。", translation: "Trước lúc thuyết trình, tim tôi đập thình thịch.", note: "Tập trung vào nhịp tim, có thể do lo, vui hoặc vận động." },
    { id: "tulay-146", meaning: "Háo hức, mong chờ", example: "旅行が楽しみでわくわくする。", translation: "Tôi háo hức mong đến chuyến đi.", note: "Thường là cảm giác vui khi chờ một điều thú vị." },
    { id: "tulay-5", meaning: "Đứng ngồi không yên", example: "結果が気になってそわそわした。", translation: "Tôi sốt ruột về kết quả nên đứng ngồi không yên.", note: "Nhấn vào vẻ bồn chồn, khó giữ bình tĩnh." },
    { id: "tulay-1", meaning: "Thấp thỏm vì lo chuyện xấu xảy ra", example: "子どもが高い所に登るのを見てはらはらした。", translation: "Tôi thấp thỏm khi thấy đứa trẻ trèo lên chỗ cao.", note: "Hay dùng khi nhìn một tình huống có thể gặp nguy hiểm." },
  ] },
  { title: "Ánh sáng", rows: [
    { id: "tulay-14", meaning: "Lấp lánh", example: "夜空の星がきらきら光っている。", translation: "Các ngôi sao trên trời đêm đang lấp lánh.", note: "Thường gợi ánh sáng lấp lánh như sao, đá quý hoặc mặt nước." },
    { id: "tulay-16", meaning: "Sáng bóng", example: "靴をぴかぴかに磨いた。", translation: "Tôi đánh giày sáng bóng.", note: "Trong ví dụ này, nhấn vào bề mặt sạch và bóng sau khi chà." },
    { id: "tulay-43", meaning: "Chói chang, gay gắt", example: "太陽がぎらぎら照りつけている。", translation: "Mặt trời chiếu chói chang.", note: "Nhấn vào ánh sáng mạnh đến mức chói mắt." },
  ] },
  { title: "Cười", rows: [
    { id: "tulay-39", meaning: "Mỉm cười vui vẻ", example: "赤ちゃんはにこにこしている。", translation: "Em bé đang cười tươi.", note: "Miêu tả nét mặt vui vẻ." },
    { id: "tulay-31", meaning: "Cười khúc khích", example: "二人は小さな声でくすくす笑った。", translation: "Hai người cười khúc khích khe khẽ.", note: "Nhấn vào tiếng cười nhỏ." },
    { id: "tulay-32", meaning: "Cười ha hả", example: "冗談を聞いてげらげら笑った。", translation: "Nghe câu nói đùa, tôi cười ha hả.", note: "Nhấn vào tiếng cười to và thoải mái." },
  ] },
  { title: "Buồn ngủ và ngủ", rows: [
    { id: "tulay-44", meaning: "Ngủ gật, chợp mắt", example: "電車の中でうとうとした。", translation: "Tôi ngủ gật trên tàu.", note: "Ở trạng thái nửa tỉnh nửa ngủ." },
    { id: "tulay-61", meaning: "Ngủ yên, ngủ ngon", example: "子どもがすやすや眠っている。", translation: "Đứa trẻ đang ngủ yên.", note: "Gợi nhịp thở nhẹ nhàng khi ngủ." },
    { id: "tulay-30", meaning: "Ngủ say", example: "疲れたのか、弟はぐうぐう寝ている。", translation: "Có lẽ vì mệt nên em trai tôi đang ngủ say.", note: "Gợi ngủ sâu, đôi khi có tiếng ngáy." },
  ] },
  { title: "Bước đi và chuyển động", rows: [
    { id: "tulay-3", meaning: "Chậm chạp, lề mề", example: "渋滞で車がのろのろ進んでいる。", translation: "Do tắc đường, xe nhích đi chậm chạp.", note: "Nhấn vào tốc độ chậm." },
    { id: "tulay-38", meaning: "Bước nhanh, đều", example: "彼は駅へすたすた歩いていった。", translation: "Anh ấy bước nhanh về phía ga.", note: "Nói về cách bước đi nhanh, gọn." },
    { id: "tulay-74", meaning: "Lảo đảo, không vững", example: "熱があって足元がふらふらする。", translation: "Vì bị sốt, tôi đứng không vững.", note: "Nhấn vào sự mất thăng bằng trong ví dụ này." },
  ] },
  { title: "Nước và độ ướt", rows: [
    { id: "tulay-47", meaning: "Mưa ào ào", example: "外では雨がざあざあ降っている。", translation: "Bên ngoài mưa đang đổ ào ào.", note: "Gợi âm thanh của mưa lớn hoặc nước đổ mạnh." },
    { id: "tulay-52", meaning: "Nhỏ từng giọt", example: "蛇口から水がぽたぽた落ちている。", translation: "Nước đang nhỏ từng giọt từ vòi.", note: "Gợi từng giọt rơi liên tiếp." },
    { id: "tulay-9", meaning: "Ướt sũng", example: "雨で服がびしょびしょになった。", translation: "Quần áo tôi ướt sũng vì mưa.", note: "Tả tình trạng của đồ bị ướt." },
  ] },
] as const;
