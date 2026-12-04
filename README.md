# Youplay

**Language / ภาษา:** [English](#english) | [ภาษาไทย](#thai)

<a id="english"></a>

A lightweight, personal ad-free YouTube playlist and music queue web player featuring a dark glassmorphism UI and a zero-backend static architecture.

> **[Launch Live Demo →](https://athpx.github.io/Youplay/)**

---

## Features

- **Ad-Free Personal Playback:** Embedded YouTube playback with automatic queue advancement from track to track.
- **Flexible URL & Playlist Support:** Paste direct YouTube video URLs, regular playlists, or YouTube Mix (`RD...`) links straight into the queue.
- **Instant Keyword Search:** Search YouTube directly with quick-pick results to either add tracks to your queue or play them immediately.
- **Drag-and-Drop Queue Management:** Reorder tracks effortlessly via drag-and-drop, with automatic queue persistence in `localStorage`.
- **Zero-Backend Static Architecture:** Works out of the box with direct YouTube video links (via YouTube oEmbed), and optionally unlocks search and playlist expansion using the YouTube Data API v3 via `config.js` or the in-app `🔑` key setting.

---

## Project Structure

```text
Youplay/
├── .github/
│   └── workflows/
│       └── static.yml    # GitHub Pages deployment workflow
├── img/
│   └── icon.ico          # App favicon
├── config.example.js     # Example API key configuration template
├── index.html            # Main application page
├── script.js             # Player, search, queue, and storage logic
├── style.css             # Dark glassmorphism UI styles
├── LICENSE               # MIT License
└── README.md             # Project documentation
```

---

## Getting Started (Local Setup)

1. **Clone the repository:**

   ```bash
   git clone https://github.com/athpx/Youplay.git
   cd Youplay
   ```

2. **Configure a YouTube Data API v3 key (optional):**

   > **Note:** Pasting direct YouTube video URLs works immediately without an API key. An API key is only needed for keyword search and loading full playlists/mixes.

   - **Option A — In-App Key Setting (Recommended for quick setup):**
     Open `index.html` in your browser (or serve the folder with a local static server such as `npx serve .` or `python -m http.server 8000`), click the **`🔑`** button, and enter your YouTube Data API v3 key. The key is stored locally in your browser's `localStorage`.

   - **Option B — `config.js` File:**
     Copy `config.example.js` to `config.js` and insert your API key:

     ```bash
     cp config.example.js config.js
     ```

     `config.js` is listed in `.gitignore` so your local key will not be committed to Git.

---

## Deploying Your Own Fork (GitHub Pages)

1. **Fork** this repository to your GitHub account.
2. Go to your fork's **Settings → Pages** and set **Source** to **GitHub Actions** (using `.github/workflows/static.yml`).
3. *(Optional)* To bake a YouTube Data API v3 key into your deployed site, add a repository secret named `YOUTUBE_API_KEY` under **Settings → Secrets and variables → Actions**. Otherwise, visitors (or you) can supply a personal key at runtime using the in-app `🔑` button.

---

## Security Best Practices (API Key Hardening)

Because Youplay is a client-side static web app, any key placed in `config.js` or injected at build time is readable by the browser. Follow these practices to protect your Google Cloud project:

- **Never commit `config.js` with a real API key** to Git. If an API key was ever committed or exposed in Git history, **revoke and rotate it immediately** in the Google Cloud Console.
- **Restrict your API key in Google Cloud Console:**
  - **Application restrictions (HTTP referrers):** Limit usage to your deployed origin and local development URLs, for example:
    - `https://<your-username>.github.io/*`
    - `http://localhost:*`
  - **API restrictions:** Restrict the key exclusively to **YouTube Data API v3**.
  - **Quota limits:** Configure reasonable daily quota caps in Google Cloud Console to prevent unexpected usage spikes.

---

## License & Attribution

Youplay is open-source software licensed under the [MIT License](LICENSE).

Anyone is welcome to freely use, copy, modify, merge, publish, distribute, and fork this project — please preserve credit and attribution to **Athip Pijarana ([@athpx](https://github.com/athpx))** in all copies, forks, or substantial portions of the software.

---

<a id="thai"></a>

## Youplay (ภาษาไทย)

เว็บเล่นเพลงและจัดคิว Playlist จาก YouTube แบบส่วนตัว ไม่มีโฆษณาคั่น มาพร้อมดีไซน์โทนมืด (Dark Glassmorphism) และทำงานแบบ Static 100% โดยไม่ต้องมีเซิร์ฟเวอร์หลังบ้าน

> **[เปิดใช้งาน Live Demo →](https://athpx.github.io/Youplay/)**

---

### ฟีเจอร์หลัก

- **เล่นเพลงต่อเนื่องแบบส่วนตัว ไม่มีโฆษณาคั่น:** ฝังตัวเล่น YouTube พร้อมระบบเล่นคลิปถัดไปในคิวอัตโนมัติเมื่อจบเพลง
- **รองรับลิงก์หลายรูปแบบ:** วางลิงก์วิดีโอเดี่ยว, ลิงก์ Playlist ปกติ หรือลิงก์ YouTube Mix (`RD...`) เพื่อเพิ่มเข้าคิวได้ทันที
- **ค้นหาเพลงได้ทันที:** พิมพ์ชื่อเพลงหรือคำค้นหาเพื่อเลือกกดเพิ่มเข้าคิว หรือกดเล่นทันที
- **ลากสลับลำดับ & บันทึกคิวอัตโนมัติ:** จัดเรียงลำดับเพลงในคิวด้วยการลากวาง (Drag & Drop) และบันทึกคิวไว้ใน `localStorage` ของเบราว์เซอร์
- **ไม่ต้องมี Backend:** วางลิงก์วิดีโอ YouTube ตรงๆ เล่นได้ทันทีโดยไม่ต้องใช้ API Key (ดึงชื่อคลิปผ่าน YouTube oEmbed) และรองรับการใส่ YouTube Data API v3 Key ผ่านปุ่ม `🔑` บนหน้าเว็บหรือไฟล์ `config.js` เพื่อใช้ฟีเจอร์ค้นหาและโหลด Playlist เต็มรูปแบบ

---

### โครงสร้างโปรเจกต์

```text
Youplay/
├── .github/
│   └── workflows/
│       └── static.yml    # เวิร์กโฟลว์สำหรับอัปโหลดขึ้น GitHub Pages
├── img/
│   └── icon.ico          # ไอคอนหน้าเว็บ (Favicon)
├── config.example.js     # ไฟล์ตัวอย่างสำหรับตั้งค่า API Key
├── index.html            # หน้าเว็บหลักของแอปพลิเคชัน
├── script.js             # โค้ดควบคุมตัวเล่น, การค้นหา, คิวเพลง และการบันทึกข้อมูล
├── style.css             # ไฟล์ตกแต่งหน้าตาเว็บ (Dark Glassmorphism)
├── LICENSE               # สัญญาอนุญาต MIT License
└── README.md             # คู่มือการใช้งาน (English / ภาษาไทย)
```

---

### วิธีติดตั้งและใช้งานในเครื่อง (Local Setup)

1. **โคลนโปรเจกต์ลงเครื่อง:**

   ```bash
   git clone https://github.com/athpx/Youplay.git
   cd Youplay
   ```

2. **ตั้งค่า YouTube Data API v3 Key (ไม่บังคับ):**

   > **หมายเหตุ:** หากวางลิงก์วิดีโอ YouTube ตรงๆ สามารถใช้งานได้ทันทีโดยไม่ต้องมี API Key แต่หากต้องการพิมพ์ค้นหาชื่อเพลงหรือดึงข้อมูล Playlist จำเป็นต้องใช้ API Key

   - **วิธีที่ 1 — ใส่คีย์ผ่านปุ่มบนหน้าเว็บ (แนะนำ สะดวกที่สุด):**
     เปิดไฟล์ `index.html` ในเบราว์เซอร์ (หรือรัน Static Server ในเครื่อง เช่น `npx serve .` หรือ `python -m http.server 8000`) จากนั้นกดปุ่ม **`🔑`** แล้ววาง YouTube Data API v3 Key ของคุณ (คีย์จะถูกบันทึกไว้ใน `localStorage` ของเบราว์เซอร์เครื่องคุณเท่านั้น)

   - **วิธีที่ 2 — สร้างไฟล์ `config.js`:**
     คัดลอกไฟล์ `config.example.js` เป็น `config.js` แล้วใส่ API Key ลงไป:

     ```bash
     cp config.example.js config.js
     ```

     ไฟล์ `config.js` ถูกเพิ่มไว้ใน `.gitignore` แล้ว จึงไม่ถูกอัปโหลดขึ้น GitHub โดยไม่ตั้งใจ

---

### วิธีนำไปเปิดเว็บของตัวเองผ่าน GitHub Pages (สำหรับคน Fork)

1. กด **Fork** โปรเจกต์นี้ไปยังบัญชี GitHub ของคุณ
2. เข้าไปที่ **Settings → Pages** ของ Repo ที่ Fork มา แล้วตั้งค่า **Source** เป็น **GitHub Actions** (ระบบจะใช้ไฟล์ `.github/workflows/static.yml`)
3. *(ไม่บังคับ)* หากต้องการฝัง YouTube Data API v3 Key ไว้ในหน้าเว็บที่ Publish เลย ให้ไปเพิ่ม Secret ชื่อ `YOUTUBE_API_KEY` ที่ **Settings → Secrets and variables → Actions** หรือปล่อยว่างไว้แล้วให้ผู้ใช้งานกดใส่คีย์ส่วนตัวผ่านปุ่ม `🔑` บนหน้าเว็บก็ได้

---

### คำแนะนำด้านความปลอดภัยของ API Key

เนื่องจาก Youplay เป็นเว็บ Static ฝั่งผู้ใช้ (Client-side) คีย์ใดๆ ที่ใส่ใน `config.js` หรือฝังตอน Build จะสามารถถูกอ่านได้จากเบราว์เซอร์ แนะนำให้ตั้งค่าป้องกันใน Google Cloud Console ดังนี้:

- **ห้าม Commit ไฟล์ `config.js` ที่มีคีย์จริง** ขึ้น GitHub และหากเคยมีคีย์หลุดขึ้นประวัติ Git ไปแล้ว ให้รีบ **ลบ/สร้างคีย์ใหม่ (Revoke & Rotate)** ใน Google Cloud Console ทันที
- **ตั้งค่าจำกัดสิทธิ์คีย์ใน Google Cloud Console:**
  - **Application restrictions (HTTP referrers):** จำกัดให้ใช้ได้เฉพาะโดเมนของคุณและเครื่องตัวเอง เช่น:
    - `https://<your-username>.github.io/*`
    - `http://localhost:*`
  - **API restrictions:** จำกัดสิทธิ์คีย์ให้เรียกใช้ได้เฉพาะ **YouTube Data API v3** เท่านั้น
  - **Quota limits:** ตั้งเพดานโควต้าการใช้งานรายวันให้เหมาะสมเพื่อป้องกันการใช้งานเกินคาด

---

### สัญญาอนุญาตและเครดิต (License & Attribution)

Youplay เป็นโปรเจกต์ Open-Source ภายใต้สัญญาอนุญาต [MIT License](LICENSE)

เปิดกว้างให้ทุกคนนำไปใช้งาน คัดลอก ดัดแปลง แก้ไข หรือ Fork ต่อยอดได้ฟรี — กรุณาคงข้อความแสดงเครดิตและลิขสิทธิ์ของผู้พัฒนา **Athip Pijarana ([@athpx](https://github.com/athpx))** ไว้ในสำเนาหรือโปรเจกต์ที่นำไปพัฒนาต่อด้วยครับ
