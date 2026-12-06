import { N3_DEC_2026_GOI } from "./jlptPredictionN3Dec2026Goi.ts";
import { N3_DEC_2026_BUNPO, N3_DEC_2026_LISTENING } from "./jlptPredictionN3Dec2026BunpoListening.ts";
import { N3_DEC_2026_READING } from "./jlptPredictionN3Dec2026Reading.ts";
import { GOI_FURIGANA, BUNPO_FURIGANA } from "./jlptPredictionFuriganaGoiBunpo.ts";
import { READING_FURIGANA, LISTENING_FURIGANA } from "./jlptPredictionFuriganaReadingListening.ts";

export type PredictionLevel = "N5" | "N4" | "N3" | "N2" | "N1";
export type PredictionMonth = 7 | 12;
export type PredictionSection = "goi" | "bunpo" | "reading" | "listening";

export interface PredictionEntry {
  number: number;
  group: number;
  ja: string;
  vi: string;
  explanation: string;
  explanationReadings?: Readonly<Record<string, string>>;
  answer?: number;
  answerNeedsVerification?: boolean;
  note?: string;
}

interface PredictionEdition {
  id: string;
  level: PredictionLevel;
  year: number;
  month: PredictionMonth;
  source: string;
  sections: Record<PredictionSection, readonly PredictionEntry[]>;
  furigana?: Record<PredictionSection, Readonly<Partial<Record<string, string>>>>;
  groupLabels: Record<PredictionSection, Record<number, string>>;
  sectionNotes?: Partial<Record<PredictionSection, string>>;
}

export const JLPT_PREDICTION_ARCHIVE: readonly PredictionEdition[] = [{
  id: "n3-2026-12",
  level: "N3",
  year: 2026,
  month: 12,
  source: "Bốn ảnh chụp bài TikTok của 千葉(chiba), ghi ngày 06/12/2026.",
  sections: {
    goi: N3_DEC_2026_GOI,
    bunpo: N3_DEC_2026_BUNPO,
    reading: N3_DEC_2026_READING,
    listening: N3_DEC_2026_LISTENING,
  },
  furigana: {
    goi: GOI_FURIGANA,
    bunpo: BUNPO_FURIGANA,
    reading: READING_FURIGANA,
    listening: LISTENING_FURIGANA,
  },
  groupLabels: {
    goi: { 1: "Đọc Kanji", 2: "Chọn cách viết", 3: "Từ theo ngữ cảnh", 4: "Từ gần nghĩa", 5: "Cách dùng từ" },
    bunpo: { 1: "Chọn mẫu ngữ pháp", 2: "Sắp xếp câu", 3: "Ngữ pháp trong đoạn văn" },
    reading: { 4: "Đoạn văn ngắn", 5: "Đoạn văn vừa", 6: "Đoạn văn dài", 7: "Tìm thông tin" },
    listening: { 1: "Hiểu yêu cầu", 2: "Bắt ý chính", 3: "Hiểu tổng quan", 4: "Diễn đạt theo tình huống", 5: "Phản xạ nhanh" },
  },
  sectionNotes: {
    reading: "Phần này ghi lại phương án được chọn trong ảnh. Chưa có bài đọc và câu hỏi đầy đủ để đối chiếu.",
    listening: "Phần này ghi lại các lựa chọn trong ảnh. Chưa có audio hoặc transcript để đối chiếu.",
  },
}];
