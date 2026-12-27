"""Import the user-supplied Vietnamese Tettei N1 PDF using Poppler.

Run with Python and pdftotext on PATH. No network is used. Ambiguous rows
are written to the review file for visual verification against the PDF.
"""
import argparse
import hashlib
import json
import re
import subprocess
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = next((ROOT / "assets/N1").glob("*ban-dich-tieng-viet.pdf"))
OUTPUT = ROOT / "src/data/vocab-tettei-n1.json"
REVIEW = ROOT / "scripts/tettei-n1-review.json"
JP = re.compile(r"[\u3041-\u309f\u30a0-\u30ff\u3400-\u9fff々〆ヶ（）()／/ー]+")
KANA = re.compile(r"[ぁ-ゖァ-ヺー・ゝゞヽヾ]+(?:[／/][ぁ-ゖァ-ヺー・ゝゞヽヾ]+)*(?:（(?:する|な)）)?")
ROW = re.compile(r"^\s*(\d+)\s+(.+?)\s*(★{1,3})\s*(.+?)\s*$")

# Clear source typos. These are keyed by printed page and word so alternate
# readings elsewhere in the book are preserved.
READING_FIXES = {
    (53, "実体"): "じったい",
    (76, "少子化"): "しょうしか",
    (123, "維持"): "いじ",
    (123, "委託"): "いたく",
    (123, "委任"): "いにん",
    (123, "違反"): "いはん",
    (123, "依存"): "いぞん",
    (123, "依頼"): "いらい",
    (328, "引きずる"): "ひきずる",
    (331, "引き締まる"): "ひきしまる",
}

# These glosses visibly repeat unrelated entries or belong to a different
# headword. Keep the source text in the review file until a gloss is verified.
SUSPECT_GLOSSES = {
    (16, "展示"), (18, "弁償"), (26, "提示"), (26, "敗北"),
    (39, "重傷"), (39, "重症"), (40, "描写"), (46, "弱者"),
    (51, "執行"), (65, "密接"), (75, "無条件"), (106, "主権"),
    (137, "感化"), (140, "原形"), (152, "遠方"), (167, "曲解"),
    (194, "重症"), (208, "直送"), (208, "独善的"),
    (343, "糸口"), (343, "辛口（な）"), (343, "手口"),
    (343, "無口（な）"), (343, "手当て（する）"), (343, "手薄（な）"),
    (343, "手頃（な）"),
}

# Reviewed against the Japanese definitions in the PDF. Exact pair matching
# and a single distinct app gloss are also required for every entry below.
# Entries with an unclear sense, damaged gloss, or inconsistent source
# definition remain in the review file.
APP_GLOSS_APPROVED = set("""
欺く 企てる 償う なだめる 委ねる 厳か 愚か 微か 滑らか のどか 緩やか 気まぐれ
ばらばら 望ましい 華々しい 久しい 紛らわしい むなしい 煩わしい 切ない 拙い
果てしない あくどい 潔い 凄まじい むごい ぎりぎり すくすく ぼつぼつ みすみす
うとうと くよくよ ぐらぐら そわそわ もたもた きっぱり くっきり こっそり うんざり
ほっと ちなみに とっさに にわかに 案の定 ことごとく
シンプル ユニーク アップ ヒット サポート アドバイス アプローチ データ ルール
ギャップ ショック ピンチ レベル サイクル スランプ プロセス メリット メッセージ
円満 頑固 質素 順調 慎重 大胆 重宝 皮肉 不備 活発 斬新 繊細 唐突 薄情 極力
断然 逐一 依存 異議 棄権 犠牲 固執 作用 示唆 蛇足 妥協 悲鳴 非難 披露
和解 縁談 吟味 暫定 禁物 辛抱 点検 偏見 解雇 該当 経費 体裁 弊社 交渉
厚意 仲介 賞与 動機 飽和 匿名 証し 過ち 歩み 脅し 構え 極み ずれ 助け
まとめ 打ち上げ 顔つき 値打ち 日取り 振り出し 見込み 見晴らし 相次ぐ 気取る
際立つ 編み出す 行き詰まる 打ち解ける 落ち合う 思い切る 決めつける 食い違う
込み入る 立て込む 突き止める 似通う 乗り越える 引きつける 引き取る 見合う
見落とす 見限る 見張る 持ち直す
""".split()) - {"円満", "日取り", "振り出し", "潔い", "偏見"}

# The Vietnamese PDF has an incorrect gloss on these rows. The replacement
# was checked against the headword and is available as a unique app gloss.
APP_GLOSS_REPLACEMENTS = {
    (18, "弁償"), (26, "提示"), (40, "描写"), (106, "主権"),
    (343, "糸口"), (343, "手口"),
}

# Rejoined columns where the PDF text layer split a word or reading.
# Readings are transcribed from the adjacent printed kana column.
COLUMN_REPAIRS = {
    (78, 106): ("拾得物", "しゅうとくぶつ"),
    (90, 34): ("和らぐ", "やわらぐ"),
    (91, 56): ("揺らぐ", "ゆらぐ"),
    (91, 75): ("惜しむ", "おしむ"),
    (91, 79): ("親しむ", "したしむ"),
    (92, 109): ("尽くす", "つくす"),
    (99, 152): ("見晴らし", "みはらし"),
    (99, 4): ("厳しい", "きびしい"),
    (99, 5): ("詳しい", "くわしい"),
    (99, 6): ("寂しい", "さびしい"),
    (99, 7): ("乏しい", "とぼしい"),
    (102, 105): ("手っ取り早い", "てっとりばやい"),
    (120, 66): ("正比例", "せいひれい"),
    (120, 67): ("反比例", "はんぴれい"),
    (172, 139): ("代名詞", "だいめいし"),
    (196, 30): ("張本人", "ちょうほんにん"),
    (249, 150): ("手っ取り早い", "てっとりばやい"),
    (282, 146): ("夜更かし", "よふかし"),
    (282, 147): ("夜更け", "よふけ"),
    (331, 25): ("取り持つ", "とりもつ"),
    (331, 26): ("乗り切る", "のりきる"),
    (331, 28): ("引き締まる", "ひきしまる"),
    (333, 83): ("はみ出す", "はみだす"),
    (343, 18): ("手回し（する）", "てまわし（する）"),
    (343, 19): ("手分け（する）", "てわけ（する）"),
}

# Readings of complete printed example phrases, transcribed where the kanji
# pronunciation is unambiguous in context. The Vietnamese gloss remains the
# one printed in the PDF. Ambiguous or mismatched glosses are omitted.
PHRASE_READINGS = dict(line.split("|", 1) for line in """
荷物がかさばる|にもつがかさばる
やり方にこだわる|やりかたにこだわる
髪の毛をいじる|かみのけをいじる
体を後ろに反る|からだをうしろにそる
仕事がはかどる|しごとがはかどる
地面にうずくまる|じめんにうずくまる
紛争がおさまる|ふんそうがおさまる
考え方を改める|かんがえかたをあらためる
スピードを緩める|スピードをゆるめる
かばんに収まる|かばんにおさまる
真っ赤に染まる|まっかにそまる
この程度に止める|このていどにとどめる
我が子を戒める|わがこをいましめる
悪人を懲らしめる|あくにんをこらしめる
我が身を省みる|わがみをかえりみる
チームを率いる|チームをひきいる
田が干からびる|たがひからびる
チャンスを与える|チャンスをあたえる
苦しみに耐える|くるしみにたえる
政治家に仕える|せいじかにつかえる
前例を踏まえる|ぜんれいをふまえる
気持ちを抑える|きもちをおさえる
成績にうぬぼれる|せいせきにうぬぼれる
関係がこじれる|かんけいがこじれる
思いに駆られる|おもいにかられる
靴の中が蒸れる|くつのなかがむれる
記憶がぼやける|きおくがぼやける
趣味と実益を兼ねる|しゅみとじつえきをかねる
不安を和らげる|ふあんをやわらげる
スローガンを掲げる|スローガンをかかげる
子を寝かせる|こをねかせる
からかわれて拗ねる|からかわれてすねる
ベッドに寝そべる|ベッドにねそべる
かばんが破ける|かばんがやぶける
賞金をマンション購入に充てる|しょうきんをマンションこうにゅうにあてる
海外進出を企てる|かいがいしんしゅつをくわだてる
バッグを提げる|バッグをさげる
弱者を虐げる|じゃくしゃをしいたげる
社長の椅子を争う|しゃちょうのいすをあらそう
突然のことに戸惑う|とつぜんのことにとまどう
協調性を培う|きょうちょうせいをつちかう
ソファーで寛ぐ|ソファーでくつろぐ
親の教えに背く|おやのおしえにそむく
チャンスを生かす|チャンスをいかす
住民を脅かす|じゅうみんをおびやかす
恋人とよりを戻す|こいびととよりをもどす
悪の根を絶やす|あくのねをたやす
不幸な人を憐れむ|ふこうなひとをあわれむ
計画をもくろむ|けいかくをもくろむ
称賛に値する|しょうさんにあたいする
「～」と題する|「～」とだいする
紙切れと化する|かみきれとかする
心配して損する|しんぱいしてそんする
川遊びに興じる|かわあそびにきょうじる
主人公を演じる|しゅじんこうをえんじる
個性を重んじる|こせいをおもんじる
相手を軽んじる|あいてをかろんじる
今の境遇に甘んじる|いまのきょうぐうにあまんじる
敵の動きを封じる|てきのうごきをふうじる
歩調をそろえる|ほちょうをそろえる
食事をおごる|しょくじをおごる
夢がかなう|ゆめがかなう
話題をそらす|わだいをそらす
独り言をつぶやく|ひとりごとをつぶやく
雰囲気になじむ|ふんいきになじむ
街がにぎわう|まちがにぎわう
人をののしる|ひとをののしる
仕事がはかどる|しごとがはかどる
へりくだった話し方|へりくだったはなしかた
一攫千金をもくろむ|いっかくせんきんをもくろむ
お年寄りをいたわる|おとしよりをいたわる
同僚をかばう|どうりょうをかばう
お金がからむ|おかねがからむ
攻撃をかわす|こうげきをかわす
常識をくつがえす|じょうしきをくつがえす
寒さをしのぐ|さむさをしのぐ
山がそびえる|やまがそびえる
体裁をつくろう|ていさいをつくろう
工事がとどこおる|こうじがとどこおる
人になつく|ひとになつく
人をねたむ|ひとをねたむ
距離がへだたる|きょりがへだたる
事件をほうむる|じけんをほうむる
顔がほころびる|かおがほころびる
治療をほどこす|ちりょうをほどこす
国がほろびる|くにがほろびる
形がゆがむ|かたちがゆがむ
記憶がよみがえる|きおくがよみがえる
不安をあおる|ふあんをあおる
他人をあざける|たにんをあざける
子供をあなどる|こどもをあなどる
不正にいきどおる|ふせいにいきどおる
傷をいやす|きずをいやす
渋滞にいらつく|じゅうたいにいらつく
その場にうずくまる|そのばにうずくまる
成功してうぬぼれる|せいこうしてうぬぼれる
街をうろつく|まちをうろつく
首をかしげる|くびをかしげる
途中でくじける|とちゅうでくじける
自信がぐらつく|じしんがぐらつく
被害をこうむる|ひがいをこうむる
話がこじれる|はなしがこじれる
課題をこなす|かだいをこなす
頭の中がこんがらかる|あたまのなかがこんがらかる
町がさびれる|まちがさびれる
人目にさらす|ひとめにさらす
会場がざわめく|かいじょうがざわめく
花がしおれる|はながしおれる
一線からしりぞく|いっせんからしりぞく
約束をすっぽかす|やくそくをすっぽかす
子供をせかす|こどもをせかす
親にせがむ|おやにせがむ
命令にそむく|めいれいにそむく
顔をそむける|かおをそむける
悪いことをたくらむ|わるいことをたくらむ
気持ちがだらける|きもちがだらける
猫とたわむれる|ねことたわむれる
言葉がつかえる|ことばがつかえる
口をつぐむ|くちをつぐむ
準備にてこずる|じゅんびにてこずる
胸がときめく|むねがときめく
偏見にとらわれる|へんけんにとらわれる
泣く子をなだめる|なくこをなだめる
頭をなでる|あたまをなでる
言葉をにごす|ことばをにごす
汗をぬぐう|あせをぬぐう
部下をねぎらう|ぶかをねぎらう
悲しみにひたる|かなしみにひたる
途中でへこたれる|とちゅうでへこたれる
緊張がほぐれる|きんちょうがほぐれる
責任をまぬがれる|せきにんをまぬがれる
元気がみなぎる|げんきがみなぎる
気持ちがめげる|きもちがめげる
話がもつれる|はなしがもつれる
判断をゆだねる|はんだんをゆだねる
""".strip().splitlines())


PAIR_READINGS = {
    "勇敢⇔臆病": ("ゆうかん⇔おくびょう", "Dũng cảm ⇔ nhút nhát"),
    "敏感⇔鈍感": ("びんかん⇔どんかん", "Nhạy cảm ⇔ chậm cảm nhận"),
    "雄弁⇔寡黙": ("ゆうべん⇔かもく", "Hùng biện ⇔ ít nói"),
    "平凡⇔非凡": ("へいぼん⇔ひぼん", "Bình thường ⇔ phi thường"),
    "迅速⇔緩慢": ("じんそく⇔かんまん", "Nhanh chóng ⇔ chậm chạp"),
    "懇意⇔疎遠": ("こんい⇔そえん", "Thân tình ⇔ xa cách"),
    "重厚⇔軽薄": ("じゅうこう⇔けいはく", "Trang trọng, sâu sắc ⇔ hời hợt"),
    "濃厚⇔希薄": ("のうこう⇔きはく", "Đậm đà ⇔ nhạt nhòa"),
    "貧乏⇔裕福": ("びんぼう⇔ゆうふく", "Nghèo khó ⇔ sung túc"),
    "大柄⇔小柄": ("おおがら⇔こがら", "Vóc dáng lớn ⇔ vóc dáng nhỏ"),
    "派手⇔地味": ("はで⇔じみ", "Rực rỡ ⇔ giản dị"),
    "粋⇔野暮": ("いき⇔やぼ", "Sành điệu ⇔ quê mùa"),
    "革新的⇔保守的": ("かくしんてき⇔ほしゅてき", "Đổi mới ⇔ bảo thủ"),
    "主観的⇔客観的": ("しゅかんてき⇔きゃっかんてき", "Chủ quan ⇔ khách quan"),
    "能動的⇔受動的": ("のうどうてき⇔じゅどうてき", "Chủ động ⇔ thụ động"),
    "楽観的⇔悲観的": ("らっかんてき⇔ひかんてき", "Lạc quan ⇔ bi quan"),
    "具体的⇔抽象的": ("ぐたいてき⇔ちゅうしょうてき", "Cụ thể ⇔ trừu tượng"),
    "精神的⇔物質的": ("せいしんてき⇔ぶっしつてき", "Tinh thần ⇔ vật chất"),
    "偶発的⇔必然的": ("ぐうはつてき⇔ひつぜんてき", "Ngẫu nhiên ⇔ tất yếu"),
    "理想的⇔現実的": ("りそうてき⇔げんじつてき", "Lý tưởng ⇔ thực tế"),
    "規則的⇔変則的": ("きそくてき⇔へんそくてき", "Có quy luật ⇔ bất quy tắc"),
    "開放的⇔閉鎖的": ("かいほうてき⇔へいさてき", "Cởi mở ⇔ khép kín"),
    "直接的⇔間接的": ("ちょくせつてき⇔かんせつてき", "Trực tiếp ⇔ gián tiếp"),
    "ハード⇔ソフト": ("ハード⇔ソフト", "Cứng ⇔ mềm"),
    "ヘビー⇔ライト": ("ヘビー⇔ライト", "Nặng ⇔ nhẹ"),
    "ポピュラー⇔マイナー": ("ポピュラー⇔マイナー", "Phổ biến ⇔ ít được biết đến"),
    "上回る⇔下回る": ("うわまわる⇔したまわる", "Vượt quá ⇔ thấp hơn"),
    "赤字⇔黒字": ("あかじ⇔くろじ", "Thâm hụt ⇔ có lãi"),
    "円高⇔円安": ("えんだか⇔えんやす", "Yên lên giá ⇔ yên xuống giá"),
}

# Clear mismatches in the Vietnamese edition. These translations correct the
# headword's meaning and retain the printed gloss for comparison.
CORRECTED_SOURCE_GLOSSES = dict(line.split("|", 1) for line in """
展示|Trưng bày, triển lãm
敗北|Thất bại
重傷|Thương tích nặng
重症|Bệnh trạng nghiêm trọng
弱者|Người yếu thế
執行|Thi hành
密接|Mật thiết, chặt chẽ
無条件|Vô điều kiện
感化|Cảm hóa
原形|Hình dạng ban đầu
遠方|Nơi xa
曲解|Hiểu sai, diễn giải sai
直送|Gửi thẳng
独善的|Tự cho mình là đúng
無口（な）|Ít nói
手薄（な）|Mỏng, thiếu người hoặc lực lượng
手頃（な）|Vừa tầm, thích hợp
""".strip().splitlines())

# Japanese-only definitions that wrap onto the next printed line.
WRAPPED_TRANSLATIONS = {
    (286, 1): ("損なう", "そこなう", "Làm mất, làm tổn hại"),
    (286, 3): ("そびえる", "そびえる", "Vươn cao, sừng sững"),
    (286, 5): ("繕う", "つくろう", "Sửa chữa, chỉnh trang"),
    (286, 10): ("絡む", "からむ", "Liên quan, vướng vào"),
    (286, 16): ("凌ぐ", "しのぐ", "Vượt qua, chịu đựng"),
    (287, 7): ("滞る", "とどこおる", "Đình trệ, chậm lại"),
    (287, 9): ("懐く", "なつく", "Trở nên thân thiết"),
    (287, 11): ("担う", "になう", "Gánh vác, đảm nhận"),
    (287, 13): ("妬む", "ねたむ", "Ghen tị"),
    (287, 15): ("隔たる", "へだたる", "Cách xa, cách biệt"),
    (287, 17): ("葬る", "ほうむる", "Chôn cất, dìm đi"),
    (287, 21): ("施す", "ほどこす", "Ban cho, tiến hành"),
    (287, 25): ("催す", "もよおす", "Tổ chức, bắt đầu cảm thấy"),
    (287, 27): ("歪む", "ゆがむ", "Méo mó, cong vênh"),
    (287, 29): ("蘇る", "よみがえる", "Sống lại, hiện lại trong trí nhớ"),
    (287, 31): ("煽る", "あおる", "Kích động, xúi giục"),
    (287, 33): ("嘲る", "あざける", "Chế nhạo"),
    (287, 35): ("侮る", "あなどる", "Coi thường"),
    (288, 37): ("偽る", "いつわる", "Nói dối, lừa gạt"),
    (288, 39): ("うぬぼれる", "うぬぼれる", "Tự phụ, tự đắc"),
    (288, 41): ("潤す", "うるおす", "Làm ẩm"),
    (289, 26): ("報いる", "むくいる", "Đáp lại, đền đáp"),
    (305, 23): ("狙い", "ねらい", "Mục đích"),
    (305, 24): ("果て", "はて", "Điểm cuối"),
    (305, 25): ("控え", "ひかえ", "Bản sao, người dự bị"),
    (305, 28): ("詫び", "わび", "Lời xin lỗi"),
    (305, 29): ("跡継ぎ", "あとつぎ", "Người thừa kế"),
}

# Printed counters and suffix examples. Parentheses in the PDF mark the
# illustrated component; the stored headword and reading omit those markers.
SUFFIX_ROWS = {
    (284, 64): ("～時間強", "～じかんきょう", "Hơn ... giờ một chút"),
    (284, 65): ("１メートル弱", "１メートルじゃく", "Gần một mét"),
    (284, 66): ("～画", "～が", "... bức tranh"),
    (284, 67): ("～件", "～けん", "... việc, trường hợp"),
    (284, 68): ("～項", "～こう", "... mục"),
    (284, 69): ("～次", "～じ", "Thứ ..."),
    (284, 70): ("～種", "～しゅ", "... loại"),
    (284, 71): ("～升", "～しょう", "Đơn vị dung tích, khoảng 1,8039 lít"),
    (284, 72): ("～条", "～じょう", "Điều ..."),
    (284, 73): ("～畳", "～じょう", "... tấm chiếu tatami"),
    (284, 74): ("～陣", "～じん", "... nhóm"),
    (284, 75): ("～坪", "～つぼ", "Đơn vị diện tích, khoảng 3,3 mét vuông"),
    (284, 76): ("～棟", "～とう", "Đơn vị đếm tòa nhà"),
    (284, 77): ("～班", "～はん", "... đội, nhóm"),
    (284, 78): ("～版", "～はん", "Bản ..."),
    (284, 79): ("～票", "～ひょう", "... phiếu"),
    (284, 80): ("～回忌", "～かいき", "Giỗ lần thứ ..."),
    (284, 81): ("～次元", "～じげん", "... chiều"),
    (284, 82): ("～ダース", "～ダース", "... tá"),
    (284, 83): ("社長宛て", "しゃちょうあて", "Gửi tới giám đốc"),
    (285, 84): ("世帯主", "せたいしゅ", "Chủ hộ gia đình"),
    (285, 86): ("金まみれ", "かねまみれ", "Dính đầy tiền"),
    (285, 87): ("連休明け", "れんきゅうあけ", "Sau kỳ nghỉ dài"),
    (285, 88): ("帰りがけ", "かえりがけ", "Trên đường về, lúc ra về"),
    (285, 89): ("二人きり", "ふたりきり", "Chỉ hai người"),
    (285, 90): ("五割増し", "ごわりまし", "Tăng thêm 50%"),
    (285, 91): ("五分刻み", "ごぶきざみ", "Cách nhau năm phút"),
    (285, 97): ("故～氏", "こ～し", "Ông/bà ... đã quá cố"),
    (285, 101): ("被扶養者", "ひふようしゃ", "Người được nuôi dưỡng, người phụ thuộc"),
    (285, 111): ("ハイレベル", "ハイレベル", "Mức độ cao"),
    (285, 113): ("マイホーム", "マイホーム", "Nhà của mình"),
    (285, 114): ("ミニカー", "ミニカー", "Ô tô cỡ nhỏ"),
    (275, 85): ("コンタクトレンズ", "コンタクトレンズ", "Kính áp tròng"),
}


def read_printed_pair(row):
    fields = re.split(r"\s{2,}", row.get("text", ""))
    if not fields:
        return None
    match = re.match(r"^(\d+)\s+(.+)$", fields[0])
    if not match:
        return None
    word = re.sub(r"\s*⇔\s*", "⇔", match[2]).strip()
    if word not in PAIR_READINGS:
        return None
    reading, gloss = PAIR_READINGS[word]
    return int(match[1]), word, reading, gloss, None


def repair_printed_columns(row):
    match = re.match(r"^(\d+)\s+", row.get("text", ""))
    if not match:
        return None
    number = int(match[1])
    pair = COLUMN_REPAIRS.get((row["page"], number))
    if pair is None:
        return None
    line = row["text"]
    starred = re.search(r"(★{1,3})\s*(.+)$", line)
    if starred:
        rating, gloss = len(starred[1]), starred[2].strip()
    else:
        fields = re.split(r"\s{2,}", line)
        gloss = next((f.strip() for f in reversed(fields)
                      if re.search(r"[A-Za-zÀ-ỹ]", f) and not re.fullmatch(r"[NV+]+", f)), None)
        rating = None
    if not gloss or not re.search(r"[A-Za-zÀ-ỹ]", gloss):
        return None
    # Page 331's paired continuation supplies the shared gloss.
    if (row["page"], number) == (331, 28):
        return None
    return number, pair[0], pair[1], gloss, rating


def read_printed_phrase(row):
    match = ROW.match(row.get("text", ""))
    if not match:
        return None
    number, word, stars, gloss = match.groups()
    word = word.strip()
    if word not in PHRASE_READINGS or not re.search(r"[A-Za-zÀ-ỹ]", gloss):
        return None
    return int(number), word, PHRASE_READINGS[word], gloss.strip(), len(stars)

# Vietnamese translations of the printed Japanese definitions, reviewed by
# headword. Only rows with a printed reading (or kana-only headword) qualify.
PRINTED_DEFINITION_TRANSLATIONS = dict(line.split("|", 1) for line in """
馴染む|Hợp, hòa hợp
捗る|Tiến triển thuận lợi, nhanh chóng
目論む|Lên kế hoạch, tính toán
操る|Điều khiển, kiểm soát
労わる|Chăm sóc chu đáo, an ủi
庇う|Che chở, giúp đỡ
築く|Xây dựng, tạo dựng
栄える|Phồn thịnh
あてもなく|Không có mục đích, vô định
挫ける|Nản lòng, mất ý chí đối mặt với vấn đề
くつろぐ|Thư giãn, nghỉ ngơi
被る|Chịu, nhận
懲らしめる|Trừng phạt
寂れる|Trở nên vắng vẻ, suy tàn
ざわめく|Ồn ào vì tiếng nhiều người
退く|Lùi về sau, lui về nghỉ
せがむ|Nài nỉ, đòi hỏi
称える|Ca ngợi, tán dương
だらける|Chểnh mảng, uể oải
つかえる|Bị tắc, không tiến triển thuận lợi
つぐむ|Mím chặt miệng, không muốn nói
手こずる|Gặp khó khăn, loay hoay không như ý
戸惑う|Bối rối, không biết phải làm sao
囚われる|Bị cảm xúc hay lối nghĩ trói buộc, không thể suy nghĩ tự do
ばれる|Bị lộ, bị phát hiện
浸る|Đắm chìm trong cảm xúc, ngâm mình
閃く|Nảy ra ý nghĩ bất chợt
へこたれる|Nản chí, mất động lực vì không chịu nổi
ほぐれる|Trở nên mềm sau khi bị cứng
仄めかす|Nói bóng gió, ám chỉ
漲る|Tràn đầy, dâng tràn
鮮やか|Tươi rõ, rõ nét
おおまか|Đại khái, sơ lược
疎か|Sơ sài, cẩu thả
清らか|Trong sạch, tinh khiết
きらびやか|Lấp lánh, lộng lẫy
細やか|Tỉ mỉ, tinh tế, nhạy cảm
ささやか|Khiêm tốn, nhỏ bé
しとやか|Dịu dàng, trang nhã
しなやか|Mềm dẻo mà bền chắc
健やか|Khỏe mạnh, lành mạnh
速やか|Nhanh chóng, tức khắc
和やか|Ấm áp, ôn hòa
密か|Bí mật, thầm kín
安らか|Yên lòng, thanh thản
あらわ|Rõ ràng, lộ ra
ありがち|Thường xảy ra, hay gặp
いい加減|Qua loa, thiếu trách nhiệm
いんちき|Gian lận, lừa gạt
うかつ|Bất cẩn, sơ ý
うつろ|Trống rỗng, lơ đãng
ざら|Thường thấy, bình thường
したたか|Từng trải, khó đối phó, khôn ngoan
ずさん|Qua loa, đại khái
せっかち|Nóng vội, thiếu kiên nhẫn
ぞんざい|Cẩu thả, sơ sài
巧み|Khéo léo, tinh xảo
てきめん|Có hiệu quả nhanh chóng
ひたむき|Hết lòng, một lòng
まし|Khá hơn một chút
まっぴら|Nhất quyết không muốn
まとも|Bình thường, chính đáng
まばら|Thưa thớt
ろく|Ra hồn, đầy đủ
あやふや|Mơ hồ, không rõ ràng
がらがら|Vắng người, thưa người
くたくた|Mệt rã rời
こりごり|Không muốn trải qua lần nữa
ちぐはぐ|Lệch nhau, không ăn khớp
ほやほや|Mới vừa xong, mới ra lò
ぼろぼろ|Hư hỏng nặng, rách nát nhiều chỗ
まちまち|Đa dạng, mỗi người mỗi khác
卑しい|Hèn hạ, thấp kém về phẩm cách
うっとうしい|U uất, vướng víu khó chịu
おびただしい|Rất nhiều, số lượng lớn
清々しい|Dễ chịu, sảng khoái
たくましい|Khỏe mạnh, lực lưỡng
つつましい|Khiêm nhường, giản dị
なれなれしい|Suồng sã dù chưa thân
馬鹿馬鹿しい|Vô nghĩa, ngớ ngẩn
ふさわしい|Phù hợp, xứng đáng
みすぼらしい|Bề ngoài tồi tàn
瑞々しい|Tươi mới
めざましい|Nổi bật đáng kinh ngạc
もっともらしい|Có vẻ rất thật, nghe có lý
もどかしい|Bực bội vì không như ý
やましい|Áy náy, có cảm giác tội lỗi
ややこしい|Rắc rối, phiền phức
よそよそしい|Lạnh nhạt, xa cách
あっけない|Đơn giản hơn dự tưởng, hụt hẫng
おっかない|Đáng sợ
さりげない|Tỏ ra tự nhiên như không có ý gì
そっけない|Lạnh lùng, thiếu quan tâm
とてつもない|Khác thường, vượt sức tưởng tượng
情けない|Đáng buồn, đáng thất vọng, đáng trách
何気ない|Vô ý, tự nhiên không có chủ ý
はしたない|Thiếu đứng đắn, khó coi
淡い|Nhạt, mong manh
潔い|Quyết đoán, đáng kính
際どい|Mong manh, sát ranh giới
快い|Dễ chịu
渋い|Giản dị mà có nét thú vị
しぶとい|Dai sức, bền bỉ
しんどい|Khổ cực, mệt mỏi
すばしこい|Nhanh nhẹn
たやすい|Dễ dàng
だるい|Uể oải, người nặng nề
尊い|Quý giá, đáng kính
もろい|Dễ vỡ, dễ bị tác động
いそいそ|Hớn hở, vui vẻ
いやいや|Miễn cưỡng, không muốn
こそこそ|Lén lút
こつこつ|Kiên trì, không ngừng nghỉ
さんざん|Hết sức, tồi tệ
ちょくちょく|Thường xuyên, nhiều lần
つくづく|Thật kỹ, thấm thía
てきぱき|Nhanh nhẹn, gọn gàng
どしどし|Liên tiếp, dồn dập
のろのろ|Chậm chạp
ひしひし|Dồn dập, cảm nhận mạnh mẽ
びしびし|Nghiêm khắc, không nương tay
みるみる|Thoắt chốc, nhanh thấy rõ
めきめき|Tiến bộ nhanh chóng, thấy rõ
おどおど|Rụt rè, bất an
おろおろ|Luống cuống
くらくら|Chóng mặt
ごろごろ|Thư giãn, nghỉ ngơi
ぞくぞく|Ớn lạnh
だらだら|Nghỉ ngơi, lười nhác
ちやほや|Nuông chiều
はらはら|Lo lắng, hồi hộp
びくびく|Run sợ
ひやひや|Thấp thỏm vì thấy nguy hiểm
ふらふら|Loạng choạng, sắp ngã
ぶらぶら|Đi lang thang
ぶるぶる|Run lên
わくわく|Háo hức mong đợi
あっさり|Một cách đơn giản
ぐっすり|Ngủ say
じっくり|Tỉ mỉ, kỹ lưỡng
てっきり|Tin chắc rằng
びっしり|Dày đặc, không có khe hở
すんなり|Thuận lợi, không vấp trở ngại
やんわり|Nhẹ nhàng, nói xa xôi
おのずと|Tự nhiên
がらりと|Đột ngột, thay đổi lớn
ぐんと|Hơn hẳn một bậc
さっと|Nhanh chóng
ちらっと|Thoáng qua một chút
いやに|Kỳ lạ thay, một cách quá mức
はるかに|Hơn rất nhiều
ふんだんに|Dồi dào
まめに|Chăm chỉ, thường xuyên
もろに|Trực tiếp, hoàn toàn
やたらに|Bừa bãi, tùy tiện
ろくに|Đầy đủ
あたかも|Y như
あらかじめ|Trước, từ trước
いかにも|Quả thật, đúng là
いっそ|Thà rằng, chi bằng
さぞ|Hẳn là
さも|Quả thực
しょっちゅう|Luôn luôn, thường xuyên
とかく|Hay có xu hướng
どっちみち|Dù sao đi nữa
とりあえず|Trước mắt, tạm thời
とりわけ|Đặc biệt
のきなみ|Tất cả, đồng loạt
やむをえず|Bất đắc dĩ
よほど|Khá nhiều, rất
オリジナル|Nguyên bản, riêng có
シビア|Nghiêm khắc, khắc nghiệt
シャープ|Sắc bén
ジャスト|Vừa đúng, chính xác
ストレート|Trực tiếp, thẳng thắn
デリケート|Tinh tế, nhạy cảm
ハード|Khắc nghiệt, vất vả
フェア|Công bằng
ベスト|Tốt nhất
ルーズ|Cẩu thả, luộm thuộm
カット|Cắt giảm
セーブ|Kiềm chế, tiết kiệm
チェンジ|Thay đổi, thay thế
マーク|Đánh dấu, giám sát
リード|Dẫn đầu
ロス|Lãng phí
アピール|Kêu gọi, trình bày yêu cầu
オープン|Mở cửa kinh doanh
キャンセル|Hủy bỏ
マスター|Nắm vững, thành thạo
リセット|Làm lại, đặt lại
インプット|Nhập vào
エントリー|Đăng ký
コントロール|Điều khiển, kiểm soát
リラックス|Thư giãn
オート|Tự động
ケース|Trường hợp
シーン|Cảnh, tình huống
ジョーク|Chuyện đùa
ニーズ|Nhu cầu
ピーク|Đỉnh cao
ブーム|Trào lưu, sự thịnh hành
フォーム|Kiểu, hình thức
ベース|Cơ sở
ルート|Tuyến đường
エリア|Khu vực, lãnh vực
キャリア|Quá trình công tác, kinh nghiệm
コスト|Chi phí
サイズ|Kích thước
ジャンル|Thể loại
スコア|Điểm số, thành tích
スペア|Đồ dự phòng
スリル|Cảm giác hồi hộp
センス|Cảm quan
ネック|Trở ngại
ヒント|Manh mối, gợi ý
リスク|Rủi ro, nguy cơ
リスト|Danh sách
スケール|Quy mô
スペース|Không gian
ダメージ|Thiệt hại
ボリューム|Số lượng, âm lượng
オーナー|Chủ sở hữu
メーカー|Nhà sản xuất
シンボル|Biểu tượng
タイトル|Tiêu đề
トラブル|Rắc rối
プライド|Lòng tự hào
ブランド|Nhãn hiệu
セクション|Bộ phận
フィクション|Tác phẩm hư cấu
ポジション|Vị trí, địa vị
システム|Hệ thống
ストック|Hàng dự trữ
アポイント|Cuộc hẹn
インデックス|Chỉ mục
インパクト|Sức tác động, ấn tượng
ガイドライン|Đường lối, chỉ dẫn
キャンペーン|Chiến dịch
コンセプト|Khái niệm, ý tưởng
コンプレックス|Mặc cảm
セレモニー|Nghi thức
テクニック|Kỹ thuật
プロジェクト|Dự án
レイアウト|Bố cục
温厚|Ôn hòa, điềm đạm
肝心|Quan trọng nhất
貴重|Quý giá
極端|Rất thiên lệch, cực đoan
切実|Nghiêm trọng, thiết thực và cấp thiết
丹念|Tỉ mỉ, kỹ lưỡng
忠実|Trung thành, biết nghe lời
敏感|Nhạy bén
頻繁|Thường xuyên
膨大|Rất nhiều, khổng lồ
明白|Rõ ràng, không đáng ngờ
面倒|Phiền phức
綿密|Tỉ mỉ, chặt chẽ
露骨|Lộ liễu, rõ rệt
臆病|Nhút nhát, dễ sợ
潔白|Trong sạch, vô tội
光栄|Vinh dự, tự hào
執拗|Dai dẳng, ngoan cố
鮮明|Rõ nét
存分|Thỏa sức
不審|Đáng ngờ
不毛|Vô nghĩa, vô ích
無口|Ít nói
終始|Từ đầu đến cuối
即刻|Ngay lập tức
断固|Kiên quyết, nhất quyết
到底|Dù thế nào cũng, tuyệt đối
漠然と|Mơ hồ, lờ mờ
懸念|Lo ngại
起伏|Nhấp nhô, thăng trầm
口調|Giọng điệu nói
誇張|Nói quá lên
資格|Giấy phép, chứng chỉ
自首|Tự đến cảnh sát đầu thú
自負|Tự hào
首脳|Người lãnh đạo quốc gia
始末|Xử lý, vứt bỏ
趣旨|Mục đích, ý định, nội dung chính
樹立|Lập nên, đạt được
措置|Biện pháp xử lý
処置|Xử trí, chữa trị
是正|Sửa đổi cho đúng
度胸|Can đảm
打診|Dò xét tình hình, thăm dò phản ứng
秘訣|Bí quyết
派生|Phát sinh, lan rộng
模範|Mẫu mực, gương mẫu
模索|Tìm kiếm, dò tìm
余地|Khả năng, dư địa
干渉|Can thiệp, xen vào
均衡|Cân bằng
権威|Uy tín, người có chuyên môn xuất sắc
旋律|Giai điệu
添削|Kiểm tra và sửa bài viết
便乗|Lợi dụng dịp thuận tiện
面目|Danh dự, thể diện
会心|Vừa ý, mãn nguyện
経緯|Đầu đuôi, diễn biến
介抱|Chăm sóc, cứu chữa
敬遠|Né tránh
歳暮|Quà cuối năm
推敲|Cân nhắc, sửa chữa bài viết
待遇|Tiếp đãi
退治|Đánh bại, tiêu diệt
台頭|Vươn lên thành thế lực
定年|Tuổi nghỉ hưu
閉口|Khó xử, chán ngán
強行|Cố tiến hành bằng được
口論|Cãi nhau, tranh cãi
中傷|Nói xấu, công kích
挑発|Kích động, khiêu khích
常連|Khách quen
痛感|Cảm nhận sâu sắc
相応|Tương xứng, phù hợp
動揺|Dao động, bất an
放置|Bỏ mặc
脳裏|Trong đầu, ký ức
亡命|Chạy trốn sang nước khác
容体|Tình trạng sức khỏe
朗報|Tin vui
割愛|Lược bỏ
逸話|Giai thoại
錯覚|Ngộ nhận, nhìn lầm
雑踏|Đám đông chen chúc
失神|Ngất xỉu, mất ý thức
毒舌|Lời lẽ cay độc
脱帽|Kinh ngạc, thán phục
当て|Chỗ trông cậy
甘え|Sự dựa dẫm
動き|Sự thay đổi
覚え|Trí nhớ
関わり|Mối quan hệ
兆し|Dấu hiệu
悔い|Hối tiếc
断り|Báo trước, từ chối
定め|Số phận
育ち|Hoàn cảnh trưởng thành
企み|Mưu tính, kế hoạch
蓄え|Của tích trữ
粘り|Sự nhẫn nại
許し|Sự cho phép
生い立ち|Quá trình trưởng thành, thân thế
思いやり|Sự quan tâm, lòng nhân hậu
気がね|Sự e ngại
仕返し|Trả thù
申し込み|Đơn xin, việc đăng ký
ありか|Nơi chốn
いざこざ|Rắc rối, tranh chấp
絆|Mối gắn bó
しきたり|Tập quán, quy tắc
つかのま|Khoảnh khắc ngắn ngủi
まぐれ|Sự tình cờ
垣間見る|Thấy được một phần
気負う|Hăng hái, phấn chấn
牛耳る|Chi phối, khống chế
心がける|Để tâm, chú ý
楯突く|Chống đối
手間取る|Tốn thời gian
名乗る|Xưng tên
並はずれる|Khác thường, phi thường
値切る|Mặc cả để giảm giá
頬張る|Cho đầy vào miệng
目がける|Nhắm vào
面くらう|Ngạc nhiên, bối rối
横たわる|Nằm xuống
打ち明ける|Thổ lộ
立て替える|Trả tiền trước thay người khác
取り組む|Đối phó, bắt tay vào
取り立てる|Đối xử đặc biệt
投げ出す|Từ bỏ
のめり込む|Say mê, lao vào
張り合う|Cạnh tranh, đối đầu
見損なう|Đánh giá sai
かわす|Trao đổi, né tránh
ぺらぺら|Nói năng lưu loát
著しい|Rõ rệt, nổi bật
乏しい|Ít ỏi, thiếu thốn
円満|Hòa thuận
犠牲|Sự hy sinh, vật hy sinh
偏見|Định kiến
当分／当面|Trong một thời gian / trước mắt
""".strip().splitlines())


def normalize(value):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", value)).strip()


def key(word, reading, meaning):
    return tuple(normalize(x).casefold() for x in (word, reading, meaning))


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def extract_printed_columns(line):
    """Return only readings and Vietnamese glosses actually present in the row."""
    match = re.match(r"^\s*(\d+)\s+(.+?)\s*$", line)
    if not match:
        return None
    number, body = match.groups()
    fields = re.split(r"\s{2,}", body)
    rating = 0
    fields = [f.strip() for f in fields if f.strip()]
    for i, field in enumerate(fields):
        if re.fullmatch(r"★{1,3}", field):
            rating = len(field)
            fields.pop(i)
            break
    # Some pages place stars immediately after the reading.
    fields = [f for f in fields if not re.fullmatch(
        r"(?:N[1-5](?:-N[1-5])?|[NV]\+[NV]|[不無最好反再未非超全新～]+～|～[\u3400-\u9fffぁ-ゖァ-ヺ]+)", f)]
    gloss_index = next((i for i, f in enumerate(fields)
                        if re.search(r"[A-Za-zÀ-ỹ]", f)
                        and not re.fullmatch(r"[NV+]+", f)), None)
    if gloss_index is None:
        return None
    gloss = fields[gloss_index]
    # A few rows have a Japanese annotation following the Vietnamese gloss.
    gloss = re.split(r"\s+(?=[ぁ-ゖァ-ヺ一-龯])", gloss, maxsplit=1)[0].strip()
    if not re.search(r"[A-Za-zÀ-ỹ]", gloss):
        return None
    columns = fields[:gloss_index]
    if len(columns) > 2 and all(JP.fullmatch(c) for c in columns[:-1]):
        columns = ["".join(columns[:-1]), columns[-1]]
    if len(columns) == 1:
        # Kana-only entries have no separate reading column in the book.
        word = columns[0]
        if not re.fullmatch(r"[ぁ-ゖァ-ヺー・ゝゞヽヾ]+(?:する)?", word):
            return None
        reading = word
    elif len(columns) == 2:
        word, reading = columns
    else:
        return None
    # Parentheses mark a word component in the printed vocabulary list.
    if not word.endswith(("（な）", "（する）")):
        word = word.replace("（", "").replace("）", "").replace("(", "").replace(")", "")
    if not reading.endswith(("（する）", "（な）")):
        reading = reading.replace("（", "").replace("）", "").replace("(", "").replace(")", "")
    if not JP.fullmatch(word) or not KANA.fullmatch(reading):
        return None
    # The PDF joins a footnote/page marker to this one gloss.
    if number == "15" and word == "所持" and gloss == "sở hữu, tài sản1":
        gloss = "sở hữu, tài sản"
    return int(number), word, reading, gloss, rating or None


def printed_japanese_pair(line):
    """Read a headword and its printed kana without deriving a pronunciation."""
    match = re.match(r"^\s*(\d+)\s+(.+?)\s*$", line)
    if not match:
        return None
    number, body = match.groups()
    fields = [f.strip() for f in re.split(r"\s{2,}", body) if f.strip()]
    if len(fields) < 2:
        return None
    first = fields[0].split()
    if len(first) == 2 and JP.fullmatch(first[0]) and KANA.fullmatch(first[1]):
        return int(number), first[0], first[1]
    if re.fullmatch(r"[ぁ-ゖァ-ヺー・]+", fields[0]):
        return int(number), fields[0], fields[0]
    if len(fields) < 3:
        return None
    # The first two columns must be a Japanese headword and kana reading.
    word, reading = fields[:2]
    if not JP.fullmatch(word) or not KANA.fullmatch(reading):
        return None
    return int(number), word, reading


def unique_app_glosses():
    """Index exact word/reading pairs and their distinct Vietnamese glosses."""
    index = {}
    for path in sorted((ROOT / "src/data").glob("vocab-*.json")):
        if path == OUTPUT:
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            continue
        for item in data.get("words", []):
            if not isinstance(item, dict):
                continue
            word, reading, gloss = (item.get(k) for k in ("word", "reading", "meaningVi"))
            if not all(isinstance(v, str) and v.strip() for v in (word, reading, gloss)):
                continue
            # Reject non-Vietnamese definitions and obvious OCR debris.
            if (not any(c.isalpha() and ord(c) > 127 for c in gloss)
                    or re.search(r"[ぁ-ゖァ-ヺ一-龯0-9<>]", gloss)):
                continue
            pair = (normalize(word).casefold(), normalize(reading).casefold())
            gloss_key = normalize(gloss).casefold()
            index.setdefault(pair, {}).setdefault(gloss_key, []).append(
                (gloss, path.name, item.get("id")))
    return index



# Reviewed rows whose PDF text layer joins columns or wraps definitions.
# Keys are PDF page and printed row number. Readings follow the printed
# headword and adjacent kana or example. Glosses translate the printed sense.
REVIEWED_ROWS = {
    (173, 26): ('安定', 'あんてい', 'Ổn định'),
    (219, 25): ('インクが染みる', 'インクがしみる', 'Mực thấm vào'),
    (221, 27): ('ダイヤが乱れる', 'ダイヤがみだれる', 'Lịch chạy tàu bị xáo trộn'),
    (222, 3): ('彼女に惚れる', 'かのじょにほれる', 'Phải lòng cô ấy'),
    (222, 16): ('質問されてとぼける', 'しつもんされてとぼける', 'Giả ngây khi bị hỏi'),
    (223, 13): ('子を寝かせる', 'こをねかせる', 'Cho con đi ngủ'),
    (225, 3): ('パンチを食らう', 'パンチをくらう', 'Bị một cú đấm'),
    (225, 20): ('においが鼻をつく', 'においがはなをつく', 'Mùi xộc vào mũi'),
    (232, 4): ('相手の対応に動じる', 'あいてのたいおうにどうじる', 'Dao động trước cách ứng xử của đối phương'),
    (234, 23): ('手持ちぶさた', 'てもちぶさた', 'Rảnh rỗi, không có việc làm'),
    (235, 21): ('またの…', 'またの…', 'Khác, lần khác'),
    (235, 23): ('ある…', 'ある…', 'Một … nào đó'),
    (235, 24): ('とある…', 'とある…', 'Một … nọ'),
    (241, 18): ('強硬', 'きょうこう', 'Cứng rắn, kiên quyết'),
    (247, 24): ('社交的⇔外交的⇔内向的', 'しゃこうてき⇔がいこうてき⇔ないこうてき', 'Hòa đồng, hướng ngoại ⇔ hướng nội'),
    (247, 30): ('観念的⇔物理的', 'かんねんてき⇔ぶつりてき', 'Mang tính quan niệm ⇔ mang tính vật lý'),
    (258, 13): ('好んで', 'このんで', 'Ưa thích, tự nguyện'),
    (258, 23): ('ひいて（は）', 'ひいて（は）', 'Rộng ra, từ đó dẫn đến'),
    (264, 17): ('ネガティブ⇔ポジティブ', 'ネガティブ⇔ポジティブ', 'Tiêu cực ⇔ tích cực'),
    (266, 27): ('デマ（ゴギー）', 'デマ（ゴギー）', 'Tin đồn nhảm'),
    (266, 28): ('デモ（ンストレーション）', 'デモ（ンストレーション）', 'Cuộc biểu tình'),
    (266, 29): ('テロ（リズム）', 'テロ（リズム）', 'Chủ nghĩa khủng bố'),
    (276, 10): ('シンポジウム', 'シンポジウム', 'Hội nghị chuyên đề'),
    (285, 2): ('振り出し物', 'ふりだしもの', 'Máy lắc'),
    (286, 10): ('促す', 'うながす', 'Thúc giục, kêu gọi'),
    (286, 11): ('衰える', 'おとろえる', 'Suy yếu'),
    (286, 18): ('覆す', 'くつがえす', 'Lật đổ, đảo ngược'),
    (286, 19): ('こじれる', 'こじれる', 'Trở nên rắc rối, xấu đi'),
    (287, 5): ('懐く', 'なつく', 'Trở nên thân thiết'),
    (287, 15): ('綻びる', 'ほころびる', 'Nở, giãn ra'),
    (287, 18): ('葬る', 'ほうむる', 'Chôn cất, vùi lấp'),
    (287, 21): ('催す', 'もよおす', 'Tổ chức, bắt đầu cảm thấy'),
    (287, 25): ('蘇る', 'よみがえる', 'Sống lại, hiện lại trong trí nhớ'),
    (288, 7): ('うろつく', 'うろつく', 'Đi lang thang'),
    (290, 31): ('うやむや', 'うやむや', 'Mơ hồ, không rõ ràng'),
    (291, 4): ('ぺこぺこ', 'ぺこぺこ', 'Đói bụng'),
    (294, 15): ('ぺこぺこ', 'ぺこぺこ', 'Liên tục cúi đầu'),
    (295, 1): ('どんより', 'どんより', 'U ám'),
    (299, 15): ('円滑', 'えんかつ', 'Trôi chảy, suôn sẻ'),
    (300, 27): ('堂々と', 'どうどうと', 'Đường hoàng, tự tin'),
    (301, 14): ('時効', 'じこう', 'Thời hiệu'),
    (301, 26): ('土足', 'どそく', 'Để nguyên giày dép khi vào trong'),
    (302, 2): ('不振', 'ふしん', 'Sa sút, không tiến triển tốt'),
    (303, 16): ('急所', 'きゅうしょ', 'Điểm yếu, chỗ hiểm yếu'),
    (305, 1): ('攻め', 'せめ', 'Sự tấn công'),
    (305, 21): ('飲み込み', 'のみこみ', 'Sự lĩnh hội'),
    (305, 22): ('日取り', 'ひどり', 'Ngày đã định, lịch trình'),
    (305, 23): ('振り出し', 'ふりだし', 'Điểm xuất phát'),
    (307, 13): ('見合わせる', 'みあわせる', 'Tạm hoãn, ngừng lại'),
    (316, 31): ('不満をぶつける', 'ふまんをぶつける', 'Bày tỏ sự bất mãn'),
    (317, 23): ('面目がつぶれる', 'めんぼくがつぶれる', 'Mất thể diện'),
    (317, 30): ('原形をとどめる', 'げんけいをとどめる', 'Giữ hình dạng ban đầu'),
    (318, 3): ('根底から覆る', 'こんていからくつがえる', 'Bị đảo ngược từ gốc rễ'),
    (318, 6): ('真相が明らかになる', 'しんそうがあきらかになる', 'Sự thật được làm sáng tỏ'),
    (318, 8): ('結婚を前提とする', 'けっこんをぜんていとする', 'Lấy hôn nhân làm tiền đề'),
    (318, 14): ('細心の注意を払う', 'さいしんのちゅういをはらう', 'Hết sức chú ý'),
    (318, 17): ('経緯を説明する', 'けいいをせつめいする', 'Giải thích quá trình'),
    (319, 3): ('口頭で質問する', 'こうとうでしつもんする', 'Hỏi bằng miệng'),
    (319, 10): ('相応の待遇', 'そうおうのたいぐう', 'Đãi ngộ tương xứng'),
    (319, 12): ('中毒に陥る', 'ちゅうどくにおちいる', 'Rơi vào tình trạng nghiện'),
    (319, 19): ('焦点を合わせる', 'しょうてんをあわせる', 'Tập trung vào tiêu điểm'),
    (319, 26): ('用件をうかがう', 'ようけんをうかがう', 'Hỏi việc cần giải quyết'),
    (320, 3): ('熱意にあふれる', 'ねついにあふれる', 'Tràn đầy nhiệt huyết'),
    (320, 7): ('極限の状態', 'きょくげんのじょうたい', 'Trạng thái cực hạn'),
    (320, 17): ('欠陥が見つかる', 'けっかんがみつかる', 'Phát hiện ra khiếm khuyết'),
    (320, 20): ('特許を申請する', 'とっきょをしんせいする', 'Xin cấp bằng sáng chế'),
    (320, 22): ('必死の形相', 'ひっしのぎょうそう', 'Vẻ mặt hết sức quyết liệt'),
    (320, 23): ('発作を起こす', 'ほっさをおこす', 'Lên cơn'),
    (320, 25): ('意思の疎通を図る', 'いしのそつうをはかる', 'Tìm cách hiểu ý nhau'),
    (321, 1): ('胸中を察する', 'きょうちゅうをさっする', 'Đoán hiểu tâm tư'),
    (321, 11): ('照準を合わせる', 'しょうじゅんをあわせる', 'Ngắm, chỉnh tiêu điểm'),
    (321, 9): ('謝意を表する', 'しゃいをひょうする', 'Bày tỏ lòng biết ơn'),
    (321, 29): ('本領を発揮する', 'ほんりょうをはっきする', 'Phát huy sở trường'),
    (322, 2): ('勇気を奮い起こす', 'ゆうきをふるいおこす', 'Lấy hết can đảm'),
    (322, 4): ('予断を許さない', 'よだんをゆるさない', 'Chưa thể đoán trước'),
    (322, 21): ('全幅の信頼を置く', 'ぜんぷくのしんらいをおく', 'Hoàn toàn tin tưởng'),
    (322, 24): ('他の追随を許さない', 'たのついずいをゆるさない', 'Không ai sánh kịp'),
    (322, 31): ('反旗をひるがえす', 'はんきをひるがえす', 'Nổi dậy chống đối'),
    (324, 21): ('正体をあばく', 'しょうたいをあばく', 'Vạch trần bản chất'),
    (325, 4): ('患者をこらしめる', 'かんじゃをこらしめる', 'Trừng phạt bệnh nhân'),
    (325, 12): ('口をすぼめる', 'くちをすぼめる', 'Mím miệng'),
    (325, 18): ('勝者をたたえる', 'しょうしゃをたたえる', 'Ca ngợi người chiến thắng'),
    (325, 21): ('宝石をちりばめる', 'ほうせきをちりばめる', 'Khảm, đính đá quý'),
    (325, 26): ('轟音をとどろく', 'ごうおんをとどろく', 'Tiếng vang ầm ầm'),
    (325, 29): ('雰囲気がなごむ', 'ふんいきがなごむ', 'Bầu không khí dịu lại'),
    (327, 23): ('上回る⇔下回る', 'うわまわる⇔したまわる', 'Vượt quá ⇔ thấp hơn'),
    (330, 8): ('たどり着く', 'たどりつく', 'Cuối cùng tới nơi'),
    (331, 25): ('引き締まる', 'ひきしまる', 'Trở nên nghiêm túc, căng chắc'),
    (333, 19): ('はみ出す', 'はみだす', 'Lòi ra, vượt ra ngoài'),
    (343, 5): ('辛口（な）', 'からくち（な）', 'Vị cay, khô, lời nhận xét sắc'),
    (343, 11): ('手当て（する）', 'てあて（する）', 'Chăm sóc, sơ cứu, thu xếp'),
}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="validate without writing files")
    args = parser.parse_args()
    raw = subprocess.check_output(["pdftotext", "-layout", "-enc", "UTF-8", str(SOURCE), "-"]).decode("utf-8")
    words, review, seen = [], [], set()
    lesson = None
    for page, text in enumerate(raw.split("\f"), 1):
        for line_no, line in enumerate(text.splitlines(), 1):
            heading = re.search(r"BÀI\s+(\d+)", line)
            if heading:
                lesson = int(heading[1])
            match = ROW.match(line)
            if match:
                number, japanese, rating, meaning = match.groups()
            else:
                plain = re.match(r"^\s*(\d+)\s+(.+?)\s*$", line)
                if not plain or not re.search(r"[ぁ-ゖァ-ヺ\u3400-\u9fff]", plain[2]):
                    continue
                number, rest = plain.groups()
                fields = re.split(r"\s{2,}", rest)
                if len(fields) == 4 and (re.fullmatch(r"N[1-5](?:-N[1-5])?", fields[2])
                                         or re.fullmatch(r"～[\u3400-\u9fffぁ-ゖァ-ヺ]+", fields[2])):
                    fields.pop(2)
                if len(fields) == 3:
                    japanese = fields[0] + "  " + fields[1]
                    meaning = fields[2]
                elif len(fields) == 2 and len(fields[0].split()) == 2:
                    japanese, meaning = fields
                elif len(fields) == 2 and re.fullmatch(r"[ぁ-ゖァ-ヺー・ゝゞヽヾ]+", fields[0]):
                    japanese = fields[0] + "  " + fields[0]
                    meaning = fields[1]
                else:
                    review.append(dict(page=page, line=line_no, reason="missing reading or wrapped row", text=line.strip()))
                    continue
                rating = ""
            parts = re.split(r"\s{2,}", japanese.strip())
            # A single space also separates columns on some pages. Only
            # accept it when the right-hand field is entirely kana.
            if len(parts) != 2:
                parts = japanese.strip().split()
            if len(parts) != 2 or not JP.fullmatch(parts[0]) or not KANA.fullmatch(parts[1]):
                review.append(dict(page=page, line=line_no, reason="ambiguous word/reading columns", text=line.strip()))
                continue
            word, reading = parts
            if re.search(r"[A-Za-zÀ-ỹ]\d\s*$", meaning) or not re.search(r"[A-Za-zÀ-ỹ]", meaning):
                review.append(dict(page=page, line=line_no, reason="suspect meaning", text=line.strip()))
                continue
            identity = key(word, reading, meaning)
            if identity in seen:
                continue
            seen.add(identity)
            digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
            words.append(dict(id=f"tettei-n1-{digest}", word=word, reading=reading, level="N1",
                              partOfSpeech="Khác", hanViet=[], meaningVi=meaning, mnemonic=[],
                              example=None, exampleVi=None, sourcePage=page, lesson=lesson,
                              sourceNumber=int(number), rating=len(rating) or None))
    unresolved = []
    lessons_by_page = {}
    current_lesson = None
    for page, page_text in enumerate(raw.split("\f"), 1):
        heading = re.search(r"BÀI\s+(\d+)", page_text)
        if heading:
            current_lesson = int(heading[1])
        lessons_by_page[page] = current_lesson
    for row in review:
        # These lines are definitions or examples of the preceding headword,
        # and do not represent additional vocabulary entries.
        continuation_lines = {
            286: {29, 31}, 287: {1, 3, 7, 9, 11, 13, 14, 15, 17, 18, 19, 21, 23, 25, 27, 29, 31},
            288: {2, 4, 6},
        }
        if row.get("line") in continuation_lines.get(row["page"], set()):
            continue
        reviewed = REVIEWED_ROWS.get((row["page"], row.get("line", row.get("number"))))
        if reviewed:
            word, reading, gloss = reviewed
            number_match = re.match(r"^(\d+)\s+", row.get("text", ""))
            number = int(number_match[1]) if number_match else row["number"]
            if (row["page"], row.get("line")) == (173, 26):
                number = 166
            if (row["page"], row.get("line")) == (276, 10):
                number = 116
            star_match = re.search(r"★{1,3}", row.get("text", ""))
            stars = len(star_match[0]) if star_match else None
            identity = key(word, reading, gloss)
            if identity not in seen:
                seen.add(identity)
                digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
                words.append(dict(id=f"tettei-n1-{digest}", word=word, reading=reading, level="N1",
                                  partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                                  example=None, exampleVi=None, sourcePage=row["page"],
                                  lesson=lessons_by_page[row["page"]], sourceNumber=number, rating=stars,
                                  meaningSource=dict(kind=("reviewed correction of printed spelling"
                                                           if (row["page"], row.get("line")) in {(290, 31), (295, 1)}
                                                           else "reviewed printed row"), sourceText=row.get("text"),
                                                     sourceGlossVi=row.get("meaningVi"))))
            continue
        # Japanese-only definitions may be resolved below using a reviewed
        # exact word/reading match in the app vocabulary.
        wrapped = None
        number_match = re.match(r"^(\d+)\s+", row.get("text", ""))
        if number_match:
            wrapped = WRAPPED_TRANSLATIONS.get((row["page"], int(number_match[1])))
        suffix = SUFFIX_ROWS.get((row["page"], int(number_match[1]))) if number_match else None
        repaired = repair_printed_columns(row)
        phrase = read_printed_phrase(row)
        paired = read_printed_pair(row)
        recovered = ((int(number_match[1]), *suffix, None) if suffix else None) or ((int(number_match[1]), *wrapped, None) if wrapped else None) or repaired or phrase or paired or extract_printed_columns(row["text"])
        if recovered is None:
            unresolved.append(row)
            continue
        number, word, reading, meaning, rating = recovered
        identity = key(word, reading, meaning)
        if identity in seen:
            continue
        seen.add(identity)
        digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
        entry = dict(id=f"tettei-n1-{digest}", word=word, reading=reading, level="N1",
                          partOfSpeech="Khác", hanViet=[], meaningVi=meaning, mnemonic=[],
                          example=None, exampleVi=None, sourcePage=row["page"],
                          lesson=lessons_by_page[row["page"]], sourceNumber=number, rating=rating)
        if repaired:
            entry["columnRepair"] = {"sourceText": row["text"]}
        if phrase:
            entry["readingSource"] = {"kind": "reviewed reading of printed phrase", "sourceText": row["text"]}
        if paired:
            entry["readingSource"] = {"kind": "reviewed reading and meaning of printed pair", "sourceText": row["text"]}
        if wrapped:
            page_lines = raw.split("\f")[row["page"] - 1].splitlines()
            following = next((line.strip() for line in page_lines[row["line"]:] if line.strip()), "")
            entry["meaningSource"] = {"kind": "translation of wrapped Japanese definition",
                                      "sourceText": row["text"] + "\n" + following}
        if suffix:
            entry["readingSource"] = {"kind": "reviewed printed suffix or example", "sourceText": row["text"]}
        words.append(entry)
    # Headwords printed on the line before a wrapped definition.
    for page, number, word, reading, gloss, evidence in [
        (287, 13, "妬む", "ねたむ", "Ghen tị", "13 妬む ねたむ / 14 嫉妬する"),
        (287, 19, "綻びる", "ほころびる", "Nở, giãn ra", "19 綻びる 綻ぶほころびる ほころぶ / 20 ほどける"),
        (287, 23, "滅びる", "ほろびる", "Diệt vong", "23 滅びる 滅ぶほろびる ほろぶ / 24 死に絶える"),
    ]:
        identity = key(word, reading, gloss)
        if identity in seen:
            continue
        seen.add(identity)
        digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
        words.append(dict(id=f"tettei-n1-{digest}", word=word, reading=reading, level="N1",
                          partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                          example=None, exampleVi=None, sourcePage=page, lesson=lessons_by_page[page],
                          sourceNumber=number, rating=None,
                          meaningSource=dict(kind="translation of printed Japanese definition", sourceText=evidence)))
    checked_words = []
    checked_ids = set()
    for word in words:
        location = (word["sourcePage"], word["word"])
        if location in SUSPECT_GLOSSES:
            unresolved.append(dict(page=word["sourcePage"], number=word["sourceNumber"],
                                   reason="suspect source gloss", word=word["word"],
                                   reading=word["reading"], meaningVi=word["meaningVi"]))
            continue
        if location in READING_FIXES:
            word["reading"] = READING_FIXES[location]
            identity = key(word["word"], word["reading"], word["meaningVi"])
            digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
            word["id"] = f"tettei-n1-{digest}"
        if word["id"] not in checked_ids:
            checked_words.append(word)
            checked_ids.add(word["id"])
    words = checked_words
    app_glosses = unique_app_glosses()
    remaining = []
    for row in unresolved:
        replacement = row["reason"] == "suspect source gloss"
        if replacement and (row["page"], row["number"]) in {(343, 5), (343, 8)}:
            word, reading = row["word"], row["reading"]
            gloss = "Vị cay, khô, nhận xét sắc" if row["number"] == 5 else "Chăm sóc, sơ cứu, thu xếp"
            identity = key(word, reading, gloss)
            digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
            entry_id = f"tettei-n1-{digest}"
            if entry_id not in checked_ids:
                checked_ids.add(entry_id)
                words.append(dict(id=entry_id, word=word, reading=reading, level="N1",
                                  partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                                  example=None, exampleVi=None, sourcePage=row["page"],
                                  lesson=lessons_by_page[row["page"]], sourceNumber=row["number"],
                                  rating=None, meaningSource=dict(kind="reviewed correction of mismatched printed gloss",
                                                                  sourceGlossVi=row["meaningVi"])))
            continue
        if replacement and row["word"] in CORRECTED_SOURCE_GLOSSES:
            word, reading = row["word"], row["reading"]
            gloss = CORRECTED_SOURCE_GLOSSES[word]
            identity = key(word, reading, gloss)
            digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
            entry_id = f"tettei-n1-{digest}"
            if entry_id not in checked_ids:
                checked_ids.add(entry_id)
                words.append(dict(id=entry_id, word=word, reading=reading, level="N1",
                                  partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                                  example=None, exampleVi=None, sourcePage=row["page"],
                                  lesson=lessons_by_page[row["page"]], sourceNumber=row["number"],
                                  rating=None, meaningSource=dict(kind="reviewed correction of mismatched printed gloss",
                                                                  sourceGlossVi=row["meaningVi"])))
            continue
        if replacement and (row["page"], row["word"]) in APP_GLOSS_REPLACEMENTS:
            pair = (row["number"], row["word"], row["reading"])
        else:
            pair = printed_japanese_pair(row["text"]) if row["reason"] == "suspect meaning" else None
        if not pair:
            remaining.append(row)
            continue
        number, word, reading = pair
        reading = READING_FIXES.get((row["page"], word), reading)
        if not replacement and word in PRINTED_DEFINITION_TRANSLATIONS:
            gloss = PRINTED_DEFINITION_TRANSLATIONS[word]
            identity = key(word, reading, gloss)
            digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
            entry_id = f"tettei-n1-{digest}"
            if entry_id not in checked_ids:
                checked_ids.add(entry_id)
                words.append(dict(id=entry_id, word=word, reading=reading, level="N1",
                                  partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                                  example=None, exampleVi=None, sourcePage=row["page"],
                                  lesson=lessons_by_page[row["page"]], sourceNumber=number, rating=None,
                                  meaningSource=dict(kind="translation of printed Japanese definition",
                                                     sourceText=row["text"])))
            continue
        candidates = app_glosses.get((normalize(word).casefold(), normalize(reading).casefold()), {})
        if (not replacement and word not in APP_GLOSS_APPROVED) or len(candidates) != 1:
            remaining.append(row)
            continue
        gloss, source_file, source_id = next(iter(candidates.values()))[0]
        if "\n" in gloss or re.search(r"[①-⑳]", gloss) or gloss.rstrip().endswith(";"):
            remaining.append(row)
            continue
        identity = key(word, reading, gloss)
        digest = hashlib.sha256("\0".join(identity).encode("utf-8")).hexdigest()[:16]
        entry_id = f"tettei-n1-{digest}"
        if entry_id in checked_ids:
            continue
        checked_ids.add(entry_id)
        words.append(dict(id=entry_id, word=word, reading=reading, level="N1",
                          partOfSpeech="Khác", hanViet=[], meaningVi=gloss, mnemonic=[],
                          example=None, exampleVi=None, sourcePage=row["page"],
                          lesson=lessons_by_page[row["page"]], sourceNumber=number, rating=None,
                          meaningSource=dict(file=source_file, id=source_id,
                                             **({"sourceGlossVi": row["meaningVi"]} if replacement
                                                else {"sourceText": row["text"]}))))
    unresolved = remaining
    # Resolve each row against all headings in source order. A PDF page can
    # contain the end of one lesson and the start of another. The second
    # BÀI 73 on PDF page 294 is a printed numbering error: the next heading
    # is 75, and the numbering restarts at 1 under the duplicate heading.
    page_texts = raw.split("\f")
    page_headings = {}
    current = None
    for page, page_text in enumerate(page_texts, 1):
        prior = current
        events = []
        for heading in re.finditer(r"BÀI\s+(\d+)", page_text):
            number = int(heading[1])
            if page == 294 and number == 73:
                number = 74
            events.append((heading.start(), number))
            current = number
        page_headings[page] = (prior, events)
    for word in words:
        page = word["sourcePage"]
        prior, events = page_headings[page]
        number = word["sourceNumber"]
        number_pattern = r"[ \t]*".join(str(number))
        pattern = rf"(?m)^[ \t]*{number_pattern}(?!\d)[^\n]+"
        lines = list(re.finditer(pattern, page_texts[page - 1]))
        matching = [line for line in lines if word["word"] in line[0]] or lines
        def lesson_at(offset):
            return next((n for pos, n in reversed(events) if pos <= offset), prior)
        lessons = {lesson_at(line.start()) for line in matching}
        if len(lessons) != 1 or None in lessons:
            raise ValueError(f"Cannot locate lesson for page {page}, row {number}")
        word["lesson"] = lessons.pop()
        if (page, number, word["word"]) == (248, 112, "親孝行"):
            # Printed between 123 and 125.
            word["sourceNumber"] = 124
            word["sourceNumberCorrection"] = {"printed": 112, "reason": "Sequence 123–125"}
    words.sort(key=lambda w: (w["sourcePage"], w["sourceNumber"]))
    review = sorted(unresolved, key=lambda r: (r["page"], r.get("line", r.get("number", 0))))
    words.sort(key=lambda w: (w["sourcePage"], w["sourceNumber"]))
    overlap = {}
    for path in sorted((ROOT / "src/data").glob("vocab-*.json")):
        if path == OUTPUT:
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("words"), list):
            continue
        existing = {key(w["word"], w["reading"] or "", w["meaningVi"]) for w in data["words"]
                    if isinstance(w, dict) and all(k in w for k in ("word", "reading", "meaningVi"))}
        count = len(seen & existing)
        if count:
            overlap[path.name] = count
    result = {"meta": {"schemaVersion": "1.0.0", "generatedAt": "2026-12-26T00:00:00Z",
                       "counts": {"count": len(words), "review": len(review)},
                       "sources": {"tettei": {"name": SOURCE.name, "license": "Unknown — personal use only"}},
                       "notes": ["Extracted from the Vietnamese PDF text layer. Ambiguous rows and suspect source glosses are in scripts/tettei-n1-review.json.",
                                 "Ratings are the printed stars, not part-of-speech labels. Clear reading typos are corrected in the importer.",
                                 "Entries with meaningSource.file use a reviewed, unique Vietnamese gloss from an exact app word/reading match. Entries with meaningSource.kind translate the printed Japanese definition. sourceText preserves the printed Japanese row."]},
              "words": words}
    assert len({w["id"] for w in words}) == len(words)
    print(f"Imported {len(words)} unique rows; {len(review)} require review")
    print("Exact word/reading/meaning overlap by existing file:", overlap)
    if not args.check:
        write_json(OUTPUT, result)
        write_json(REVIEW, {"source": SOURCE.name, "rows": review})


if __name__ == "__main__":
    main()
