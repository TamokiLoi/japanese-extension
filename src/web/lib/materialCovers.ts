// Covers are mapped to specific editions and levels. General collections and
// exam sessions intentionally have no cover.
const covers: Record<string, string> = {
  "Goi~tango-n1~N1": "tango-n1",
  "Goi~tango-n2~N2": "tango-n2",
  "Goi~tango-n3~N3": "tango-n3",
  "Goi~tango-n4~N4": "tango-n4",
  "Goi~tango-n5~N5": "tango-n5",
  "Goi~tettei-n1~N1": "tettei-n1",
  "Goi~kll-n2n1~N1": "kll-n2n1",
  "Goi~kll-n2n1~N2": "kll-n2n1",
  "Bunpo~try-n3~N3": "try-n3",
  "Bunpo~shinkanzen~N3": "shinkanzen-n3-bunpou",
  "Kanji~Soumatome-N1-index~N1": "soumatome-n1-kanji",
  "Đọc hiểu~shinkanzen~N3": "shinkanzen-n3-dokkai",
  "Nghe hiểu~shinkanzen~N3": "shinkanzen-n3-choukai",
  "Nghe hiểu~speedmaster~N3": "speedmaster-n3-choukai",
  "Nghe hiểu~soumatome~N3": "soumatome-n3-choukai",
  "Luyện đề~500mon-n1~N1": "500mon-n1",
  "Luyện đề~500mon-n2~N2": "500mon-n2",
  "Luyện đề~500mon~N3": "500mon-n3",
  "Luyện đề~500mon-n4~N4": "500mon-n4n5",
  "gokaku-n1": "gokaku-n1",
};

export function materialCover(id: string): string | undefined {
  const cover = covers[id];
  return cover ? `${import.meta.env.BASE_URL}book-covers/${cover}.webp` : undefined;
}
