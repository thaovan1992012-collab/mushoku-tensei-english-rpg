# Mushoku English 3D RPG — Thất Nghiệp Chuyển Sinh: 0.0 → 8.5 IELTS

Ứng dụng web học tiếng Anh chuẩn hóa theo lộ trình **IELTS 0.0 → 8.5 (CEFR A1 → C2)** kết hợp thế giới **Game 3D Anime RPG (Three.js + UnrealBloom)** lấy cảm hứng từ *Mushoku Tensei: Jobless Reincarnation*.

🌐 **Trang Web Chạy 24/24 (GitHub Pages):** `https://thaovan1992012-collab.github.io/mushoku-tensei-english-rpg/`

---

## ✨ Tính Năng Nổi Bật

- **7 Thế Giới 3D Tương Tác (Three.js + Spell VFX):**
  1. **Làng Buena** (`0.0 – 3.5` • A1) — Roxy & Paul
  2. **Thành Roa** (`4.0 – 5.0` • A2–B1) — Eris & Ghislaine
  3. **Ma Giới — Dead End** (`5.0 – 6.0` • B1+) — Ruijerd
  4. **Millis & Shirone** (`6.0 – 6.5` • B2) — Zanoba & Paul
  5. **Đại Học Ma Thuật Ranoa** (`6.5 – 7.5` • B2+–C1) — Fitz (Sylphie) & Nanahoshi
  6. **Mê Cung Begaritt** (`7.5 – 8.0` • C1+) — Roxy & Hydra Chín Đầu
  7. **Bước Ngoặt 4 — Long Thần Orsted** (`8.0 – 8.5` • C2 Mastery)
- **Visual Novel Cốt Truyện Anime + Light Novel Ngoại Truyện Lồng Tiếng:**
  - Lọc **Tất Cả**, **Anime Chính Tuyến**, và **LN Ngoại Truyện Lồng Tiếng**.
  - Phát âm chuẩn Anh-Anh (`en-GB`), Anh-Mỹ (`en-US`), Anh-Úc (`en-AU`) qua Web Speech API.
  - Bấm trực tiếp vào từ vựng trong câu thoại để tra IPA, nghĩa Việt và **Lưu vào Ma Pháp Thư (SRS)**.
- **Chiến Đấu Boss 4 Kỹ Năng IELTS + Ma Pháp Vô Niệm:**
  - **Listening**, **Reading**, **Grammar**, **Speaking (Silent Casting bằng Micro / Speech Recognition)** và **Writing (Chấm bài & gợi ý Band 8.5)**.
  - Trả lời đúng tự động tung chiêu 3D (*Thủy Cầu*, *Thạch Pháo*, *Đầm Lầy*, *Lôi Vân*, *Quang Chi Kiếm*).
- **Ma Pháp Thư (Flashcard SRS & Lộ Trình IELTS):**
  - Thuật toán lặp lại ngắt quãng SM-2 (`Again`, `Hard`, `Good`, `Easy`), từ điển theo Arc và biểu đồ điểm 6 kỹ năng.
- **Tủ Đồ 3D & Triệu Hồi Gacha:**
  - Skin nhân vật (Long Thần Orsted, Ma Pháp Giáp MK-I, Eris Cuồng Kiếm Vương...), Thú cưng 3D (Thánh Thú Leo, Hỏa Long Con...), Pháp trượng & Vũ khí hiển thị trực tiếp trong thế giới 3D kèm bonus EXP / Kim Cương.
- **Shop Kim Cương VietQR MB Bank & Bảng Quản Trị Chủ Web:**
  - Thanh toán qua mã QR động **MB Bank (`0775877921` — `HOANG ANH TUAN`)** kèm ảnh QR dự phòng.
  - Mã tân thủ miễn phí: **`MUSHOKU85`** (+320 💎).
  - Bảng **Chủ Web** (Owner PIN: **`8585`**): duyệt/từ chối đơn nạp, tạo mã Giftcode `RANOA-XXXX-XXXX`, sao lưu & khôi phục Save Code đa thiết bị.

---

## 🎮 Điều Khiển Trong Thế Giới 3D

- **Di chuyển:** Nhấn chuột trái xuống mặt đất để đi tới vị trí đó, hoặc dùng phím **`W A S D` / Phím mũi tên** (hoặc Joystick trên thiết bị di động).
- **Xoay góc nhìn / Zoom:** Giữ chuột phải (hoặc kéo trên màn hình cảm ứng) và cuộn chuột để phóng to/thu nhỏ.
- **Tương tác NPC / Boss:** Bấm trực tiếp vào nhân vật 3D hoặc nhãn tên nổi trên màn hình để trò chuyện luyện tiếng Anh hoặc khiêu chiến Boss IELTS.

---

## ☁️ Vận Hành 24/24 Trên Cloud (Miễn Phí, Không Cần Bật Máy Tính)

1. **GitHub Pages + GitHub Actions (`.github/workflows/deploy.yml`):**
   - Mỗi lần `git push` lên nhánh `main`, GitHub Actions tự động cài đặt (`npm ci`), build bản tối ưu (`npm run build`) và deploy lên GitHub Pages chạy 24/24 toàn cầu.
2. **Vercel (`vercel.json`):**
   - Có sẵn cấu hình SPA rewrite; chỉ cần import repo vào Vercel là có bản mirror tốc độ cao.

---

## 🛠️ Chạy Cục Bộ (Local Development)

```bash
npm install
npm run dev
```

Kiểm tra TypeScript & build production:

```bash
npx tsc --noEmit
npm run build
```
