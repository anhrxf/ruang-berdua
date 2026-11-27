export type PartnerId = "p1" | "p2";

export interface Profile {
  p1Name: string;
  p2Name: string;
  p1Status: string;
  p2Status: string;
  p1UpdatedAt: string;
  p2UpdatedAt: string;
  lastNudge?: { from: PartnerId; text: string; at: string };
}

export interface CountdownItem {
  id: string;
  title: string;
  date: string;
}

export interface DailyQuestionEntry {
  id: string;
  date: string;
  question: string;
  p1Answer?: string;
  p2Answer?: string;
}

export interface FoodOption {
  id: string;
  name: string;
  category: string;
  p1Vote?: "yes" | "no";
  p2Vote?: "yes" | "no";
}

export interface MovieItem {
  id: string;
  title: string;
  genre: string;
  watched: boolean;
  p1Rating?: number;
  p2Rating?: number;
  note?: string;
}

export interface PlacePin {
  id: string;
  name: string;
  city: string;
  status: "visited" | "wishlist";
  date?: string;
  rating?: number;
  note: string;
  mapsUrl?: string;
}

export interface PolaroidItem {
  id: string;
  title: string;
  date: string;
  caption: string;
  imageDataUrl: string;
}

export interface MixtapeItem {
  id: string;
  title: string;
  artist: string;
  url: string;
  note: string;
  addedBy: PartnerId;
  date: string;
}

export interface TimeCapsuleItem {
  id: string;
  title: string;
  openDate: string;
  message: string;
  author: PartnerId;
}

export interface VoucherItem {
  id: string;
  title: string;
  detail: string;
  scratched: boolean;
  redeemed: boolean;
  redeemedAt?: string;
}

export interface QuizQuestion {
  id: string;
  author: PartnerId;
  question: string;
  answer: string;
  guess?: string;
  isCorrect?: boolean;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target: number;
  current: number;
  logs: { by: PartnerId; amount: number; date: string }[];
}

export interface BucketItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChatMessage {
  id: string;
  sender: PartnerId;
  text: string;
  imageDataUrl?: string;
  mediaType?: "image" | "video" | "audio";
  mediaUrl?: string;
  isSticker?: boolean;
  replyTo?: { senderName: string; text: string };
  timeLabel: string;
}

export interface StickerItem {
  id: string;
  name: string;
  imageDataUrl: string;
}

export interface AppState {
  pin?: string;
  p1Email: string;
  p2Email: string;
  p1Pin: string;
  p2Pin: string;
  profile: Profile;
  countdowns: CountdownItem[];
  dailyQuestions: DailyQuestionEntry[];
  foods: FoodOption[];
  movies: MovieItem[];
  places: PlacePin[];
  polaroids: PolaroidItem[];
  mixtapes: MixtapeItem[];
  capsules: TimeCapsuleItem[];
  vouchers: VoucherItem[];
  quizzes: QuizQuestion[];
  savings: SavingsGoal[];
  buckets: BucketItem[];
  messages: ChatMessage[];
  stickers: StickerItem[];
}