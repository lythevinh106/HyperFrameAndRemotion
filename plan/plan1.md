# Plan 1: Tích Hợp Kinetograph (Độc Lập Ngoài App) Vào `HyperFrameAndRemotion`

> **Nguyên tắc thực thi (`/karpathy-guidelines`):**
> - **Cách ly tuyệt đối (Zero-Bug Guarantee):** Không sửa 1 dòng code hay skill nào trong repo `filmcraft` (`vox-style`, `filmcraft-director-content`, `crates/`), không build lại `filmcraft.exe`.
> - **Đơn giản & thực dụng (Simplicity First):** Chỉ tạo đúng 1 composition smoke test ở Giai đoạn 1 (`VoxTimelineTest`) kèm bảng màu/font Vox; không đẻ thừa nhiều template trước khi chạy thực chiến.
> - **Kiểm chứng bằng số liệu (Goal-Driven):** Mọi bước đều có điều kiện đạt cụ thể (`doctor` pass → `check`/`lint` 0 lỗi → `strip` xem chữ Việt → `ffprobe` kiểm tra `.mp4` & `.mov` Alpha → rồi mới ghi `mcp_config.json`).

---

## 1. Bảng Quyết Định Đã Chốt (`/grill-me` Q1–Q10)

| Hạng mục | Phương án chốt | Lý do chính |
|---|---|---|
| **Q1 — Khung dự án** | `TSX / Remotion` (`kinetograph init .`) | Có `check` (`tsc`), `lint`, nhận `--props` JSON tái sử dụng theo từng video; vẫn render được `.html` rời khi cần. |
| **Q2 & Q9 — Phiên bản & MCP** | Khóa cứng `kinetograph@0.4.0-rc.1`; MCP trỏ file local `node .../dist/cli.js mcp` | Hỗ trợ đủ ProRes 4444 Alpha (`#102`), skill tách gọn 3 mảnh, giấy phép **Apache-2.0**, có sẵn prebuilt Windows x64 (`@kinetographdev/native-win32-x64-msvc`), khởi động offline tức thì. |
| **Q3 — Skill & Quy trình cũ** | Chỉ chép **3 skill lõi** (`kinetograph`, `kinetograph-markup`, `kinetograph-render`) sang `C:\Users\Admin\.gemini\config\skills\`; **0% chạm** vào `vox-style` / `director-content` | Tránh nạp 6 skill thừa gây loãng context; **cấm** chạy `npx kinetograph skills update` (vì lệnh này tự xả 9 skill vào `.claude/.codex/.cursor/.agents`). |
| **Q4 — Nghiệm thu** | Smoke test 4 lớp: `doctor` + `lint`/`strip` tiếng Việt + render `.mp4`/`.mov` + `ffprobe` | Bắt sớm lỗi GPU/driver hoặc vỡ dấu tiếng Việt trên Windows trước khi đưa vào sản xuất. |
| **Q5 — Font & Theme Vox** | Copy 4 họ font Việt OFL từ `filmcraft\assets\fonts\` sang `public/fonts/` + tạo `src/lib/voxTheme.ts` | Render offline 100%, không bao giờ lỗi dấu Việt, đồng bộ tuyệt đối với Text Style Hub của FilmCraft. |
| **Q6 — Phạm vi Scene GĐ1** | Đúng **1 composition** `VoxTimelineTest` hỗ trợ cả `16:9` và `9:16` + biến thể nền Alpha | Chứng minh hạ tầng chạy sạch 100% trước; cần thêm template biểu đồ/trích dẫn sẽ mở rộng ở Giai đoạn 2. |
| **Q7 — Nơi lưu file xuất** | Smoke test lưu tại `HyperFrameAndRemotion/out/renders/`; clip dựng phim thật truyền `-o ...\Projects\[topic-slug]\motion\beat_XX.{mp4\|mov}` | File clip nằm chung folder với `.fcproj` → **FilmCraft tự chứa 100%, không lo `Media Offline`** nếu dọn `out/` hoặc đổi/xóa `HyperFrameAndRemotion`. |
| **Q8 — Chuẩn Codec xuất** | Toàn màn hình: **`H.264 .mp4`** (`yuv420p`, `30fps`, `crf 18`). Overlay trong suốt: **`ProRes 4444 .mov`** (`yuva444p10le`, `30fps`) | `.mp4` nhẹ cho B-roll thay cảnh `veo-omni`; `.mov` 4444 giữ kênh Alpha đè nhãn/mũi tên lên trên clip AI mượt mà trên timeline FilmCraft. |
| **Q10 — Phạm vi lượt này** | Ghi `plan1.md` và dừng để review trước khi chạy cài đặt (`Không git init`) | Kiểm soát rủi ro trước khi chạm `npm` và `mcp_config.json`. |

---

## 2. Kiến Trúc Độc Lập & Luồng Kết Nối Với FilmCraft

### Cấu trúc thư mục `HyperFrameAndRemotion` sau Giai đoạn 1
```text
C:\Users\Admin\Documents\repo\AdobeCloneApp\HyperFrameAndRemotion\
├── plan\
│   └── plan1.md                 # Tài liệu kế hoạch này
├── public\
│   ├── audio\
│   ├── fonts\                   # 4 họ font tiếng Việt OFL (copy từ filmcraft\assets\fonts\)
│   ├── images\
│   └── video\
├── src\
│   ├── index.tsx                # Đăng ký VoxTest (16:9), VoxTestVertical (9:16), VoxTestAlpha (ProRes 4444)
│   ├── lib\
│   │   └── voxTheme.ts          # Bảng màu Vox/Fern, khai báo font cục bộ, helper stepped() stop-motion
│   └── scenes\
│       └── VoxTimelineTest.tsx  # 1 scene kiểm chứng mốc thời gian + dấu tiếng Việt + thanh tiến trình
├── out\                         # Ảnh strip/still kiểm tra & video smoke test (nằm trong .gitignore)
├── node_modules\                # Đã khóa cứng kinetograph@0.4.0-rc.1 + native Win x64 prebuilt
├── package.json
└── tsconfig.json
```

### Luồng chạy thực tế (tách rời — an toàn cho `.fcproj`)
1. **Dựng Motion Graphics tại xưởng (`HyperFrameAndRemotion` via MCP `kinetograph`):**
   - Agent sửa/truyền `--props` → gọi `lint` & `strip` kiểm tra 0 tràn chữ/0 lỗi dấu Việt → gọi `render` với `-o "C:\Users\Admin\Pictures\YoutobeAsset\Projects\[topic-slug]\motion\beat_XX.mp4"` (hoặc `.mov` Alpha).
2. **Đưa vào Timeline (`FilmCraft` via MCP `filmcraft`):**
   - Gọi `media_import` nạp clip từ `...\Projects\[topic-slug]\motion\beat_XX.{mp4|mov}` → gọi `timeline.place` đặt lên track Video tại đúng `start_i`.
   - Sau bước này, toàn bộ media nằm gọn trong folder dự án Video, **`.fcproj` không phụ thuộc `HyperFrameAndRemotion`**.

---

## 3. Các Bước Triển Khai Chi Tiết (Giai đoạn 1)

### Bước 1 — Khởi tạo project & kiểm tra phần cứng (`doctor`)
> **Lưu ý chống bug (`init.ts`):** Bắt buộc chạy `npx ... init .` **TRƯỚC** `npm install` (vì nếu đã có `package.json`, `init` sẽ bỏ qua việc tạo `package.json`, `scripts` và `@types/react`). File `plan/plan1.md` đang tồn tại sẽ giữ nguyên không bị ghi đè.

1. Chạy tại `C:\Users\Admin\Documents\repo\AdobeCloneApp\HyperFrameAndRemotion`:
   - `npx --yes kinetograph@0.4.0-rc.1 init .`
   - Kiểm tra `package.json`: đảm bảo khóa đúng `"kinetograph": "0.4.0-rc.1"` (không dùng `^` để tránh tự nhảy version khi cài lại).
   - Xóa file starter `src\scenes\Title.tsx` nếu thay hẳn bằng `VoxTimelineTest.tsx` (hoặc giữ làm tối giản, tránh dead code).
2. Cài đặt gói prebuilt Windows x64:
   - `npm install`
3. Kiểm tra môi trường đồ họa (`RTX 5060` + `Node v24.14.1`):
   - `npx kinetograph doctor`
   - **Cổng chặn (Gate):** Phải thấy `addon: loaded` và kiểm tra dòng renderer (`Skia GPU` / Vulkan hoặc D3D12). **Nếu `doctor` báo lỗi, DỪNG NGAY tại đây — không ghi `mcp_config.json`.**

### Bước 2 — Chép bộ Font tiếng Việt offline & tạo `src/lib/voxTheme.ts`
1. Copy các file `.ttf` & giấy phép `OFL-*.txt` từ `c:\Users\Admin\Documents\repo\AdobeCloneApp\filmcraft\assets\fonts\` vào `HyperFrameAndRemotion\public\fonts\`:
   - `BarlowCondensed-Regular.ttf`, `BarlowCondensed-Bold.ttf`, `BarlowCondensed-ExtraBold.ttf`, `BarlowCondensed-ExtraBoldItalic.ttf`, `OFL-BarlowCondensed.txt`
   - `BeVietnamPro-Regular.ttf`, `BeVietnamPro-SemiBold.ttf`, `BeVietnamPro-Bold.ttf`, `BeVietnamPro-ExtraBold.ttf`, `OFL-BeVietnamPro.txt`
   - `Merriweather-Regular.ttf`, `Merriweather-Bold.ttf`, `OFL-Merriweather.txt`
   - `JetBrainsMono-Regular.ttf`, `OFL-JetBrainsMono.txt`
2. Tạo `src/lib/voxTheme.ts` (~30 dòng):
   - Bảng màu chuẩn Vox/Fern: nền giấy `#e8dcc4`, giấy kem `#f4ebd9`, mực đen `#1a1815`, đỏ tín hiệu `#c0392b`, vàng mù tạt `#d4a017`.
   - Khai báo tên font từ `public/fonts/` *(xác nhận cú pháp nạp font cục bộ của `0.4.0-rc.1` từ chính `node_modules/kinetograph/skills/kinetograph-markup/` sau khi Bước 1 cài xong để 100% đúng API)*.
   - Helper `stepped(frame, hold = 3)`: làm tròn bước frame để tạo cảm giác stop-motion đồng điệu với `veo-omni`.

### Bước 3 — Viết Composition Smoke Test `VoxTimelineTest` & kiểm tra khung hình
1. Tạo `src/scenes/VoxTimelineTest.tsx` (nhận `title`, `subtitle`, `years`, `transparent`) hiển thị:
   - Mốc thời gian tiếng Việt có đầy đủ dấu thanh phức tạp (ví dụ: `"1986 → 1988"`, `"HỒ SƠ MẬT CHERNOBYL"`, `"Năm cuộn băng phơi bày sự thật tại phiên tòa"`).
   - Thanh tiến trình đỏ `#c0392b` chạy theo bước `stepped()`.
   - Hỗ trợ tự co giãn layout cho cả `1920×1080` (`16:9`) lẫn `1080×1920` (`9:16`), và ẩn nền giấy khi `transparent: true` (cho Alpha `.mov`).
2. Đăng ký trong `src/index.tsx`:
   - `VoxTest` (`1920×1080`, `30fps`, `150` frames = `5s`, `transparent: false`)
   - `VoxTestVertical` (`1080×1920`, `30fps`, `150` frames = `5s`, `transparent: false`)
   - `VoxTestAlpha` (`1920×1080`, `30fps`, `150` frames = `5s`, `transparent: true`)
3. Kiểm tra không pixel + xem ảnh trước:
   - `npx kinetograph check src/index.tsx` → `0` lỗi TypeScript.
   - `npx kinetograph lint src/index.tsx --comp VoxTest` → `0` lỗi tràn chữ / thiếu font.
   - `npx kinetograph lint src/index.tsx --comp VoxTestVertical` → `0` lỗi tràn chữ `9:16`.
   - `npx kinetograph strip src/index.tsx --comp VoxTest -n 6` → mở ảnh PNG kiểm tra bằng mắt: chữ tiếng Việt đúng dấu (`ễ`, `ậ`, `ừ`, `ỏ`), không rơi về font mặc định, bố cục cân đối.

### Bước 4 — Render kiểm chứng `.mp4` + ProRes 4444 Alpha `.mov` & test `ffprobe`
1. Render cảnh toàn màn hình (`H.264`):
   ```powershell
   npx kinetograph render src/index.tsx --comp VoxTest --codec h264 --crf 18 -o out/renders/VoxTest.mp4
   ```
2. Render cảnh overlay trong suốt (`ProRes 4444 Alpha`):
   ```powershell
   npx kinetograph render src/index.tsx --comp VoxTestAlpha --codec prores --prores-profile 4444 --pixel-format yuva444p10le -o out/renders/VoxTestAlpha.mov
   ```
3. Kiểm tra thông số bằng `ffprobe` (và chụp frame PNG đầu của `VoxTestAlpha.mov` bằng `ffmpeg` nếu cần xác nhận kênh alpha thực tế `yuva444p10le`):
   - `VoxTest.mp4`: `codec_name=h264`, `pix_fmt=yuv420p`, `1920x1080`, `r_frame_rate=30/1`, `duration=5.000s`.
   - `VoxTestAlpha.mov`: `codec_name=prores`, `pix_fmt=yuva444p10le`, `1920x1080`, `r_frame_rate=30/1`, `duration=5.000s`.

### Bước 5 — Đăng ký MCP local vào `C:\Users\Admin\.gemini\config\mcp_config.json`
> Chỉ thực hiện sau khi Bước 1–4 đã pass toàn bộ.

1. Sao lưu file hiện tại sang `C:\Users\Admin\.gemini\config\mcp_config.json.bak`.
2. Thêm duy nhất key `"kinetograph"` vào `mcpServers` (giữ nguyên 100% 14 server đang có):
   ```json
   "kinetograph": {
     "command": "node",
     "args": [
       "C:/Users/Admin/Documents/repo/AdobeCloneApp/HyperFrameAndRemotion/node_modules/kinetograph/dist/cli.js",
       "mcp"
     ]
   }
   ```
3. Kiểm tra parse JSON hợp lệ bằng PowerShell (`ConvertFrom-Json`), xác nhận danh sách server gồm đủ 14 server cũ + `kinetograph` = 15 server.
   *(Lưu ý: Antigravity cần reload/mở phiên chat mới để nạp MCP server mới vừa thêm vào `mcp_config.json`.)*

### Bước 6 — Cài chọn lọc 3 Skill lõi cho Antigravity
1. Copy đúng 3 thư mục từ `HyperFrameAndRemotion\node_modules\kinetograph\skills\` vào `C:\Users\Admin\.gemini\config\skills\`:
   - `kinetograph`
   - `kinetograph-markup`
   - `kinetograph-render`
2. Không copy 6 skill còn lại (`kinetograph-create`, `-docs`, `-migrate`, `-studio`, `-upgrade`, `-taste-clone`) để giữ context gọn.
3. Xác nhận toàn bộ 12 skill `filmcraft-*` và `vox-style` trong `C:\Users\Admin\.gemini\config\skills\` vẫn nguyên vẹn 100%.

---

## 4. Tiêu Chí Nghiệm Thu Tổng Thể

- [ ] `npx kinetograph doctor` báo `addon: loaded` và renderer GPU hoạt động trên `RTX 5060`.
- [ ] `check` và `lint` trả về `0` lỗi cho cả `16:9` (`VoxTest`) và `9:16` (`VoxTestVertical`).
- [ ] Ảnh `strip` hiển thị chuẩn chữ tiếng Việt bằng bộ font từ `public/fonts/`.
- [ ] `ffprobe` xác nhận đúng codec/fps/duration cho cả `out/renders/VoxTest.mp4` (`h264`, `yuv420p`) và `out/renders/VoxTestAlpha.mov` (`prores`, `yuva444p10le`).
- [ ] `C:\Users\Admin\.gemini\config\mcp_config.json` hợp lệ JSON, giữ nguyên các server cũ + có `kinetograph`.
- [ ] `C:\Users\Admin\.gemini\config\skills\` có đúng 3 skill `kinetograph*` mới.
- [ ] `git -C "c:\Users\Admin\Documents\repo\AdobeCloneApp\filmcraft" status --short` không phát sinh bất kỳ thay đổi nào.

---

## 5. Rollback (Gỡ Sạch Trong 10 Giây) & Giai Đoạn 2 (Để Sau)

### Cách gỡ sạch nếu không muốn dùng nữa
1. Xóa key `"kinetograph"` trong `C:\Users\Admin\.gemini\config\mcp_config.json` (hoặc khôi phục từ `mcp_config.json.bak`).
2. Xóa 3 thư mục `kinetograph`, `kinetograph-markup`, `kinetograph-render` trong `C:\Users\Admin\.gemini\config\skills\`.
3. Xóa thư mục `C:\Users\Admin\Documents\repo\AdobeCloneApp\HyperFrameAndRemotion` (giữ lại `plan/` nếu muốn). Các video đã dựng trên FilmCraft hoàn toàn không bị ảnh hưởng vì file `.mp4`/`.mov` đã nằm trong folder từng dự án `Projects\[topic-slug]\motion\`.

### Giai đoạn 2 (chỉ làm sau khi test thực chiến 1–2 video thấy ngon)
1. Bổ sung thêm template tái sử dụng thực sự cần thiết (`VoxStatChart` biểu đồ số liệu, `VoxQuoteCard` trích dẫn báo chí/hồ sơ).
2. Cân nhắc thêm 1 tùy chọn **Motion Graphics (tắt mặc định)** vào Bước 2 (`Bảng Duyệt 1 Chạm`) của `filmcraft-director-content` để thay thế 2–4 cảnh nặng chữ/số liệu từ `veo-omni` sang `kinetograph` (`0 credit`).
