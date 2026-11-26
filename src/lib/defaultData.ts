import { AppState } from "./types";

export const QUESTION_BANK = [
  "Hal kecil apa minggu ini yang paling bikin kamu senyum?",
  "Kalau besok kita dikasih libur dadakan 3 hari, pengen kabur ke mana?",
  "Makanan apa yang paling kamu kangenin buat dimakan bareng lagi?",
  "Satu kebiasaan pasanganku yang kelihatannya sepele tapi sebenernya aku suka banget?",
  "Kalau kita bikin proyek atau usaha kecil bareng suatu hari nanti, pengen bidang apa?",
  "Momen paling random kita yang sampai sekarang masih lucu kalau diinget?",
  "Lagu apa yang paling cocok jadi soundtrack minggu ini buat kamu?",
];

export const INITIAL_STATE: AppState = {
  p1Email: "anhar@berdua.app",
  p2Email: "nada@berdua.app",
  p1Pin: "1111",
  p2Pin: "2222",
  profile: {
    p1Name: "Anhar",
    p2Name: "Nada",
    p1Status: "Lagi santai",
    p2Status: "Lagi kangen",
    p1UpdatedAt: "Baru saja",
    p2UpdatedAt: "Baru saja",
  },
  countdowns: [
    { id: "cd-1", title: "Anniversary Berikutnya", date: "2027-02-14" },
    { id: "cd-2", title: "Rencana Liburan Bareng", date: "2027-06-20" },
  ],
  dailyQuestions: [
    {
      id: "dq-1",
      date: new Date().toISOString().slice(0, 10),
      question: QUESTION_BANK[0],
      p1Answer: "",
      p2Answer: "",
    },
  ],
  foods: [
    { id: "f-1", name: "Ramen Pedas", category: "Makan Malam" },
    { id: "f-2", name: "Sate Taichan", category: "Jajan Malam" },
    { id: "f-3", name: "Kopi Susu & Croissant", category: "Ngopi Sore" },
    { id: "f-4", name: "Ayam Bakar Madu", category: "Makan Siang" },
    { id: "f-5", name: "Dimsum Mentai", category: "Ngemil" },
  ],
  movies: [
    { id: "m-1", title: "Past Lives", genre: "Drama / Romance", watched: false },
    { id: "m-2", title: "Knives Out", genre: "Misteri / Komedi", watched: false },
    { id: "m-3", title: "About Time", genre: "Romance", watched: true, p1Rating: 9, p2Rating: 10, note: "Endingnya ngena banget." },
  ],
  places: [
    {
      id: "pl-1",
      name: "Kopi Sudut Kota",
      city: "Palembang",
      status: "visited",
      date: "2026-10-12",
      rating: 5,
      note: "Kopi susunya pas, tempatnya tenang buat ngobrol lama.",
      mapsUrl: "https://maps.google.com/?q=Palembang",
    },
    {
      id: "pl-2",
      name: "Pantai & Sunset Trip",
      city: "Lombok",
      status: "wishlist",
      note: "Target liburan tahun depan bareng.",
      mapsUrl: "https://maps.google.com/?q=Lombok",
    },
  ],
  polaroids: [],
  mixtapes: [
    {
      id: "mx-1",
      title: "Bergema Sampai Selamanya",
      artist: "Nadhif Basalamah",
      url: "https://open.spotify.com/",
      note: "Enak diputar pas lagi di jalan malam.",
      addedBy: "p1",
      date: new Date().toISOString().slice(0, 10),
    },
  ],
  capsules: [
    {
      id: "cp-1",
      title: "Surat untuk 1 Tahun ke Depan",
      openDate: "2027-11-26",
      message: "Semoga tahun depan semua rencana kita makin banyak yang terwujud ya.",
      author: "p1",
    },
  ],
  vouchers: [
    { id: "v-1", title: "Bebas Pilih Tempat Makan", detail: "Berlaku kapan saja tanpa boleh bilang terserah.", scratched: false, redeemed: false },
    { id: "v-2", title: "Traktir Kopi / Es Krim", detail: "Bisa langsung klaim pas lagi capek atau habis kerja.", scratched: false, redeemed: false },
    { id: "v-3", title: "Nonton Film Pilihan Kamu", detail: "Bebas pilih genre apa pun malam ini.", scratched: false, redeemed: false },
  ],
  quizzes: [
    { id: "qz-1", author: "p1", question: "Minuman kopi favorit aku kalau lagi nongkrong?", answer: "Americano" },
  ],
  savings: [
    {
      id: "sv-1",
      title: "Tabungan Liburan Bareng",
      target: 5000000,
      current: 1250000,
      logs: [{ by: "p1", amount: 750000, date: "2026-11-01" }, { by: "p2", amount: 500000, date: "2026-11-10" }],
    },
  ],
  messages: [],
  stickers: [],
  buckets: [
    { id: "bk-1", text: "Masak bareng menu baru di akhir pekan", done: true },
    { id: "bk-2", text: "Roadtrip bareng tanpa buru-buru", done: false },
    { id: "bk-3", text: "Foto studio berdua buat pajangan", done: false },
  ],
};
