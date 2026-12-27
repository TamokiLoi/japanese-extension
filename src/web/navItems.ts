import type { Screen } from "../popup/App.tsx";
import {
  Home,
  BookMarked,
  Library,
  Layers,
  BookOpenText,
  Newspaper,
  PenSquare,
  GraduationCap,
  HelpCircle,
  BarChart3,
  Search,
  Info,
  Headphones,
  ClipboardCheck,
  DatabaseBackup,
  Cpu,
  CalendarCheck,
  Podcast,
  Sparkles,
  BookmarkCheck,
  Puzzle,
  Settings,
  Lightbulb,
  FileSearch,
  Languages,
} from "lucide-react";

export interface NavItem {
  screen: Screen;
  label: string;
  icon: typeof Home;
}

// Most entries mirror MenuScreen.tsx; web-only destinations are included
// here as well so the dashboard sidebar/drawer can expose them directly.
export const NAV_ITEMS: NavItem[] = [
  { screen: "menu", label: "Trang chủ", icon: Home },
  { screen: "search", label: "Tra cứu", icon: Search },
  { screen: "materials", label: "Thư viện tài liệu", icon: Library },
  { screen: "textbookStudy", label: "Học theo giáo trình", icon: BookOpenText },
  { screen: "kanji", label: "Kanji", icon: BookMarked },
  { screen: "vocab", label: "Từ vựng", icon: Library },
  { screen: "flashcards", label: "Flashcard", icon: Layers },
  { screen: "bunpo", label: "Ngữ pháp", icon: PenSquare },
  { screen: "reading", label: "Luyện đọc", icon: BookOpenText },
  { screen: "news", label: "Đọc báo", icon: Newspaper },
  { screen: "aiStories", label: "Thư viện đọc", icon: Sparkles },
  { screen: "savedStories", label: "Truyện đã lưu", icon: BookmarkCheck },
  { screen: "listening", label: "Luyện nghe", icon: Headphones },
  { screen: "podcast", label: "Podcast", icon: Podcast },
  { screen: "translationPractice", label: "Luyện dịch", icon: Languages },
  { screen: "examTips", label: "Mẹo làm bài thi", icon: Lightbulb },
  { screen: "quizBook", label: "Luyện đề", icon: GraduationCap },
  { screen: "exams", label: "Đề thi JLPT", icon: ClipboardCheck },
  { screen: "jlptPrediction", label: "Dự đoán đề JLPT", icon: FileSearch },
  { screen: "roadmap", label: "Lộ trình N3", icon: CalendarCheck },
  { screen: "quiz", label: "Quiz", icon: HelpCircle },
  { screen: "matchGame", label: "Ghép cặp", icon: Puzzle },
  { screen: "itBookVocab", label: "Từ vựng IT", icon: Cpu },
  { screen: "itBookLessons", label: "Bài học IT", icon: BookOpenText },
  { screen: "stats", label: "Thống kê", icon: BarChart3 },
  { screen: "backup", label: "Sao lưu dữ liệu", icon: DatabaseBackup },
  { screen: "guide", label: "Hướng dẫn", icon: Info },
  { screen: "settings", label: "Cài đặt", icon: Settings },
];

// Groups the sidebar/drawer nav into labeled sections (per
// UI_REVIEW_V2.md §11). "Trang chủ" and "Tra cứu" stay ungrouped/first;
// the N3 roadmap remains reachable elsewhere but is omitted from this nav.
// Screen membership only -- label/icon still comes from NAV_ITEMS.
export interface NavGroup {
  label?: string;
  screens: Screen[];
}

export const NAV_GROUPS: NavGroup[] = [
  { screens: ["menu", "search"] },
  { label: "Thư viện tài liệu", screens: ["materials", "textbookStudy"] },
  { label: "Học", screens: ["kanji", "vocab", "flashcards", "bunpo", "reading", "translationPractice", "listening"] },
  { label: "Luyện thi", screens: ["examTips", "quizBook", "exams", "jlptPrediction", "quiz", "matchGame"] },
  { label: "IT Book", screens: ["itBookLessons", "itBookVocab"] },
  { label: "Giải trí", screens: ["news", "aiStories", "savedStories", "podcast"] },
  { label: "Công cụ", screens: ["stats", "backup", "guide", "settings"] },
];
