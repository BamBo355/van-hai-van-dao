# Vân Hải Vấn Đạo — Kế hoạch sản xuất game online tu tiên 3D

> Tên đề xuất chính: **Vân Hải Vấn Đạo**  
> Tên tiếng Anh phụ: **Sea of Clouds: Path to Immortality**  
> Ý nghĩa: người chơi ngự kiếm trên biển mây, đi qua thôn làng, tông môn, bí cảnh và thiên kiếp để tìm con đường trường sinh. Tên này gắn trực tiếp với điểm khác biệt lớn nhất của game: **bay và khám phá thế giới tu tiên theo chiều dọc**, thay vì chỉ đứng dưới đất đánh quái cày cấp.

Các tên dự phòng: **Cửu Giới Phi Thăng**, **Thiên Môn Vấn Đạo**, **Linh Vực Cửu Thiên**, **Vấn Đạo Trường Sinh**.

---

## 1. Định vị game

### Một câu mô tả

**Vân Hải Vấn Đạo** là game nhập vai tu tiên online 3D trên trình duyệt, nơi người chơi tạo nhân vật nam/nữ, tu luyện qua các cảnh giới, ngự kiếm khám phá biển mây, gia nhập hoặc chống lại tông môn, săn cơ duyên, luyện đan/luyện khí, chiến đấu với yêu ma và cùng đạo hữu hộ pháp khi độ kiếp.

### Ba trụ cột trải nghiệm

1. **Bay phải sướng** — ngự kiếm, tăng tốc, lao xuống biển mây, đáp xuống thôn/tông môn/bí cảnh là cảm giác cốt lõi.
2. **Tu luyện phải có lựa chọn** — linh căn, công pháp, nhân quả, chính/tà và cơ duyên làm mỗi nhân vật khác nhau; không chỉ tăng chỉ số.
3. **Đột phá phải là sự kiện** — chuẩn bị đan dược, trận pháp, pháp khí, chọn nơi linh khí dày, nhờ đạo hữu hộ pháp và trực tiếp chống lôi kiếp.

### Nguyên tắc sống còn

- Không làm MMORPG khổng lồ ngay từ đầu. Làm **online exploration RPG theo zone/instance**, có khu vực chung, tổ đội, bí cảnh và tông môn; mở rộng dần thành thế giới lớn.
- Mỗi giai đoạn phải có bản chơi được và tiêu chí qua cổng. Không qua cổng thì không thêm hệ thống mới.
- Kiến trúc online và dữ liệu phải nghĩ từ đầu để tránh viết lại, nhưng nội dung chỉ mở theo từng lớp.
- Mọi hệ thống phải phục vụ vòng lặp chính. Tính năng hay nhưng không phục vụ vòng lặp chính sẽ để sau.

---

## 2. Vòng lặp gameplay chính

```mermaid
flowchart LR
    A[Khám phá thế giới<br/>bay, thôn, tông môn, bí cảnh] --> B[Gặp cơ duyên / nhận nhiệm vụ<br/>NPC, kỳ ngộ, săn yêu ma]
    B --> C[Thu thập<br/>linh thạch, dược liệu, pháp khí, bí kíp]
    C --> D[Tu luyện & chế tạo<br/>công pháp, luyện đan, luyện khí]
    D --> E[Đột phá cảnh giới<br/>lôi kiếp, tâm ma, hộ pháp]
    E --> F[Mở khả năng mới<br/>bay xa hơn, vùng đất cao hơn, kỹ năng mới]
    F --> A
    E --> G[Tông môn & xã hội<br/>cống hiến, tranh linh mạch, đạo hữu]
    G --> B
```

Vòng lặp ngắn trong một phiên 20–40 phút:

1. Nhận nhiệm vụ hoặc phát hiện thiên tượng/cơ duyên.
2. Bay tới địa điểm, chiến đấu hoặc giải quyết kỳ ngộ.
3. Nhận dược liệu, linh thạch, bí kíp hoặc pháp khí.
4. Về thôn/tông môn bán đồ, luyện đan, nâng công pháp.
5. Tích đủ tu vi thì chuẩn bị đột phá hoặc hẹn đạo hữu đi bí cảnh.

---

## 3. Sơ đồ quy trình sản xuất tổng thể

```mermaid
flowchart TD
    A[0. Định vị & GDD<br/>USP, người chơi, phạm vi, tên, art direction] --> B[1. Prototype cảm giác<br/>di chuyển, bay, camera, HUD, 1 đảo]
    B --> C{Cổng 1<br/>Bay có sướng và đủ mượt?}
    C -->|Chưa| B
    C -->|Rồi| D[2. Vertical Slice offline<br/>1 thôn, NPC, quái, combat, Luyện Khí → Trúc Cơ]
    D --> E{Cổng 2<br/>Chơi 30–45 phút có muốn chơi tiếp?}
    E -->|Chưa| D
    E -->|Rồi| F[3. Nền tảng online<br/>auth, nhân vật, zone, đồng bộ, chat, tổ đội]
    F --> G{Cổng 3<br/>Nhiều người chơi cùng zone ổn định?}
    G -->|Chưa| F
    G -->|Rồi| H[4. Alpha / MVP online<br/>3 zone, tới Kết Đan, tông môn cơ bản, bí cảnh]
    H --> I[5. Closed Beta<br/>cân bằng, kinh tế, PvP chọn lọc, tụ bảo các]
    I --> J[6. Open Beta & LiveOps<br/>sự kiện mùa, world boss, mở cảnh giới/vùng đất]
    J --> K[7. Mở rộng dài hạn<br/>Tiên giới, Thần giới, đa vũ trụ, WebXR/VR]

    A -.-> L[Thiết kế game & cân bằng]
    B -.-> M[Art, animation, âm thanh]
    D -.-> N[Client Three.js]
    F -.-> O[Server, database, DevOps]
    H -.-> P[Nội dung, nhiệm vụ, cộng đồng]
    I -.-> Q[QA, analytics, chống gian lận]
```

### Thứ tự phụ thuộc giữa các hệ thống

```mermaid
flowchart LR
    A[Camera & di chuyển] --> B[Thế giới & streaming]
    B --> C[Nhân vật & animation]
    C --> D[Combat & kỹ năng]
    D --> E[Tu vi & cảnh giới]
    E --> F[Vật phẩm & kinh tế]
    F --> G[NPC & nhiệm vụ]
    G --> H[Quái & AI]
    H --> I[Đồng bộ online]
    I --> J[Tông môn & xã hội]
    J --> K[PvP & endgame]
    K --> L[LiveOps & mở rộng]
```

Lý do của thứ tự này:

- Camera/di chuyển dở thì mọi hệ thống phía sau đều dở.
- Combat cần nhân vật, animation, thế giới và va chạm ổn định trước.
- Cảnh giới phải mở khả năng chơi thật, không chỉ là con số.
- Kinh tế chỉ cân bằng được khi đã biết người chơi kiếm và tiêu tài nguyên ra sao.
- Tông môn/PvP là lớp xã hội và cạnh tranh, chỉ có ý nghĩa khi vòng lặp cá nhân đã vui.

---

## 4. Lộ trình phát triển theo giai đoạn

Thời gian dưới đây là ước lượng cho **1 lập trình viên chính dùng AI hỗ trợ + asset có sẵn/tự tạo đơn giản**, làm đều đặn. Có thêm họa sĩ/animator hoặc làm toàn thời gian thì rút ngắn đáng kể. Đây là mốc lập kế hoạch, không phải cam kết phát hành.

| Giai đoạn | Thời gian gợi ý | Làm gì | Sản phẩm bàn giao | Cổng qua giai đoạn | Chưa làm |
|---|---:|---|---|---|---|
| 0. Định vị | 1–2 tuần | Chốt USP, nền tảng, art bible, GDD 5–10 trang, danh sách hệ thống P0/P1/P2 | Tài liệu thiết kế, moodboard, sơ đồ thế giới, bảng cảnh giới | Nói được game khác gì trong 30 giây | Code hệ thống lớn, mua asset hàng loạt |
| 1. Prototype cảm giác | 2–4 tuần | Nhân vật nam/nữ placeholder, đi/chạy/nhảy, ngự kiếm/bay, camera thứ ba/thứ nhất, HUD bay, 1 đảo + biển mây, linh khí nhặt được | Bản demo bay 5–10 phút | Bay mượt, đáp được, HUD rõ, mục tiêu 60 FPS desktop tầm trung | Combat phức tạp, online, tông môn |
| 2. Vertical Slice | 4–8 tuần | 1 thôn, 3–5 NPC, cửa hàng, nhiệm vụ, 2 loại quái, combat cơ bản, túi đồ, đan dược, pháp khí, Luyện Khí 1–9 → Trúc Cơ, lôi kiếp nhỏ, lưu game | Phiên chơi hoàn chỉnh 30–45 phút | Người chơi hiểu vòng lặp và muốn đột phá tiếp | PvP, đấu giá, đa vũ trụ, VR |
| 3. Nền tảng online | 4–6 tuần | Đăng nhập, tạo nhân vật, server authoritative, zone/room, đồng bộ vị trí/animation, chat, tổ đội, lưu nhân vật, reconnect | Nhiều người cùng vào 1 thôn/zone | Chơi cùng nhau ổn định, không nhân bản vật phẩm, server quyết định loot/combat | Hàng nghìn người một map, guild war |
| 4. Alpha / MVP | 8–12 tuần | 3 zone, cảnh giới tới Kết Đan, 3 đường tu, 1 tông môn + tán tu, bí cảnh tổ đội, boss, luyện đan cơ bản, cơ duyên ngẫu nhiên | Bản Alpha mời người chơi thử | Người chơi quay lại sau 1–3 ngày, kinh tế không vỡ | Tiên giới/Thần giới đầy đủ, kết hôn, nhà ở phức tạp |
| 5. Closed Beta | 8–16 tuần | Thêm tông môn, tụ bảo các/đấu giá, PvP arena hoặc vùng PvP tự chọn, sư đồ, world boss, cân bằng, chống gian lận, tối ưu mobile | Closed Beta có dữ liệu thật | Giữ chân và hiệu năng đạt mục tiêu tự đặt | Mở quá nhiều server, bán sức mạnh trực tiếp |
| 6. Open Beta / LiveOps | Liên tục | Sự kiện mùa, chương truyện, cảnh giới/vùng đất mới, cân bằng định kỳ, hỗ trợ người chơi | Game vận hành thật | Cập nhật đều mà không phá kinh tế | Thêm hệ thống chỉ vì đối thủ có |
| 7. Mở rộng | Theo mùa | Tiên giới, Thần giới, đa vũ trụ dạng instance, trọng sinh/luân hồi, WebXR/VR góc nhìn thứ nhất | Bản mở rộng lớn | Nội dung cũ vẫn có giá trị | Viết lại toàn bộ game |

### Mốc thực tế

- **2–4 tuần:** demo bay để kiểm chứng cảm giác.
- **2–3 tháng:** vertical slice chơi được một mình.
- **4–6 tháng:** MVP online nhỏ nếu phạm vi giữ kỷ luật.
- **9–18 tháng:** beta có tông môn, kinh tế, PvP và nội dung tương đối đầy đủ.
- **Nhiều năm:** thế giới hạ giới–tiên giới–thần giới hoàn chỉnh kiểu MMORPG lớn.

---

## 5. Kiến trúc kỹ thuật đề xuất

```mermaid
flowchart TD
    A[Người chơi<br/>Desktop / Mobile / WebXR sau này] --> B[Next.js<br/>trang chủ, đăng nhập, nhân vật, cửa hàng web]
    B --> C[Game Client<br/>TypeScript + Three.js]
    C <-->|WebSocket| D[Game Server authoritative<br/>Colyseus hoặc Nakama]
    D --> E[(PostgreSQL<br/>tài khoản, nhân vật, vật phẩm, tông môn)]
    D --> F[(Redis<br/>session, phòng, cache, bảng xếp hạng)]
    C --> G[CDN / Object Storage<br/>model GLB, texture KTX2, âm thanh]
    D --> H[Admin & cân bằng<br/>item, quest, NPC, spawn, sự kiện]
    D --> I[Analytics & log<br/>hiệu năng, kinh tế, chống gian lận]
```

### Lựa chọn cụ thể

- **Client:** Next.js làm vỏ web; phần game dùng TypeScript + Three.js thuần để kiểm soát game loop. Zustand chỉ giữ HUD/settings, không cập nhật React mỗi frame.
- **3D asset:** glTF/GLB, nén Draco/Meshopt cho model và KTX2/Basis cho texture. Tải theo zone, dùng LOD và InstancedMesh cho cây, đá, mây, nhà lặp lại.
- **Vật lý:** bắt đầu bằng va chạm đơn giản tự viết cho mặt đất/đảo; chỉ thêm Rapier khi thật sự cần vật lý phức tạp.
- **Server:** Colyseus nếu muốn đồng bộ TypeScript với client và tự kiểm soát room/zone. Nakama là phương án nếu ưu tiên sẵn tài khoản, bạn bè, bảng xếp hạng, lưu trữ và tính năng xã hội.
- **Dữ liệu:** PostgreSQL cho dữ liệu bền vững; Redis cho session, trạng thái phòng và cache. Mọi giao dịch vật phẩm/linh thạch phải là transaction phía server.
- **Nội dung data-driven:** cảnh giới, công pháp, kỹ năng, vật phẩm, NPC, nhiệm vụ, quái và tỉ lệ rơi nằm trong dữ liệu cấu hình, không hard-code rải rác.
- **Bảo mật:** server quyết định sát thương, loot, tiền, đột phá và giao dịch. Client chỉ gửi ý định hành động. Kiểm tra tốc độ, vị trí, hồi chiêu và quyền sở hữu vật phẩm phía server.

### Ngân sách hiệu năng

- Desktop Auto: mục tiêu 60 FPS, giới hạn devicePixelRatio khoảng 1.5.
- Mobile/Low: mục tiêu 30 FPS ổn định, giảm mây, bóng, khoảng nhìn và số NPC hiển thị.
- Mỗi zone có ngân sách riêng về số model, texture, đèn, hạt và nhân vật đồng thời.
- HUD cập nhật khoảng 10 lần/giây; số liệu bay có thể mượt bằng nội suy phía client.

---

## 6. Thiết kế hệ thống tu tiên

### 6.1. Cảnh giới gắn với khả năng chơi

| Nhóm | Cảnh giới | Mở khóa trải nghiệm |
|---|---|---|
| Hạ giới | Luyện Khí | Đi bộ, khinh công ngắn, học công pháp đầu tiên, dùng pháp khí cấp thấp |
| Hạ giới | Trúc Cơ | Ngự kiếm bay ngắn, mở túi trữ vật lớn hơn, vào bí cảnh cấp thấp |
| Hạ giới | Kết Đan | Bay xa/cao hơn, đan hỏa luyện đan tốt hơn, mở động phủ cơ bản |
| Hạ giới | Nguyên Anh | Nguyên thần xuất khiếu trinh sát, hồi sinh tại điểm neo với chi phí, mở vùng linh khí cao |
| Trung giới | Hóa Thần | Dịch chuyển ngắn, cảm nhận cơ duyên/thiên tượng, vào tông môn cấp cao |
| Trung giới | Luyện Hư | Bay qua tầng gió mạnh, mở bí cảnh không gian, pháp bảo bản mệnh |
| Trung giới | Hợp Thể | Hợp nhất nguyên thần, kỹ năng diện rộng, tranh linh mạch cấp vùng |
| Thượng giới | Đại Thừa | Chuẩn bị phi thăng, mở tiên môn, sự kiện thiên đạo lớn |
| Thượng giới | Độ Kiếp | Chuỗi lôi kiếp cuối, tâm ma và lựa chọn nhân quả quyết định kết cục |
| Phi thăng | Tiên Nhân | Mở Tiên giới như bản mở rộng/season mới, không xóa hành trình cũ |

Mỗi cảnh giới có 9 tầng hoặc Sơ kỳ–Trung kỳ–Hậu kỳ–Viên mãn. Đột phá lớn cần điều kiện: tu vi đầy, công pháp phù hợp, đan dược/trận pháp/pháp khí hỗ trợ và vượt qua thử thách.

### 6.2. Linh căn và đường tu

- **Linh căn:** Kim, Mộc, Thủy, Hỏa, Thổ; linh căn biến dị như Lôi, Băng, Phong, Ám, Quang là hiếm nhưng không mạnh tuyệt đối.
- **Pháp tu:** kỹ năng tầm xa, trận pháp, khống chế, phụ thuộc linh lực.
- **Thể tu:** máu/giáp cao, cận chiến, chịu lôi kiếp tốt, bay chậm hơn nhưng bền.
- **Kiếm tu:** tốc độ, ngự kiếm, sát thương đơn mục tiêu, yêu cầu thao tác.
- **Đan tu / Khí tu:** luyện đan/luyện khí, hỗ trợ tổ đội, kiếm linh thạch bằng nghề.
- **Tà tu:** tăng tu vi nhanh bằng phương pháp rủi ro, bị chính đạo truy nã, tâm ma cao.
- **Tán tu:** tự do, không ràng buộc tông môn, tự tìm cơ duyên nhưng thiếu tài nguyên ổn định.

Người chơi không bị khóa chết một đường ngay từ đầu. Lựa chọn lớn đầu tiên nên đến sau Trúc Cơ, khi đã hiểu game.

### 6.3. Công pháp và build nhân vật

Một build gồm:

- **Tâm pháp:** quyết định tốc độ tu luyện, thuộc tính và hiệu ứng nền.
- **Võ kỹ/pháp thuật:** kỹ năng chiến đấu chủ động.
- **Thân pháp:** khinh công, ngự kiếm, né tránh.
- **Bí thuật:** kỹ năng mạnh có điều kiện, hồi chiêu dài hoặc cái giá phải trả.
- **Pháp khí/pháp bảo:** vũ khí, hộ thân, phi kiếm, trận bàn, đan lô.

Khắc chế ngũ hành nên tạo lợi thế vừa phải, không làm một build vô dụng hoàn toàn trước build khác.

### 6.4. Tu luyện và đột phá

- Thiền định tại nơi linh khí dày cho tu vi tốt hơn; thời tiết, giờ trong game và linh mạch ảnh hưởng hiệu quả.
- Mini-game điều tức ngắn khi bế quan, không bắt người chơi nhìn thanh tiến trình quá lâu.
- Bế quan offline có giới hạn và giảm dần hiệu quả để không biến game thành chờ đợi.
- Đột phá là sự kiện chơi được: lôi kiếp đánh theo đợt, người chơi né/chống/đánh tan lôi, tâm ma tạo ảo cảnh hoặc bản sao.
- Đạo hữu có thể hộ pháp: dựng trận, hồi phục, chặn yêu ma kéo tới.
- Thất bại gây tụt một phần tu vi, nội thương hoặc tâm ma; không xóa nhân vật và không mất toàn bộ công sức.

### 6.5. Cơ duyên và thiên đạo

- Kỳ ngộ xuất hiện theo địa điểm, thời tiết, cảnh giới, nhân quả và lựa chọn trước đó.
- Ví dụ: lão giả bán bản đồ rách, mộ cổ mở khi trăng máu, linh thú bị thương, truyền thừa trong bí cảnh, NPC ẩn chỉ xuất hiện khi người chơi có danh tiếng nhất định.
- **Nhân quả:** cứu người, cướp đoạt, giết NPC, giúp tông môn đều để lại dấu vết. Thiên đạo không chỉ là điểm thiện/ác; nó ảnh hưởng lôi kiếp, kỳ ngộ và cách NPC đối xử.
- Trọng sinh/xuyên không là xuất thân nhân vật: cho ký ức/kỳ ngộ riêng, không cho sức mạnh vượt cân bằng ngay từ đầu.

### 6.6. Tông môn

MVP chỉ cần 1 tông môn chính + lựa chọn tán tu. Sau đó mở thêm:

- Chính đạo kiếm tông.
- Đan tông/thương hội.
- Ma tông/tà tu.
- Tông môn người chơi tự lập ở giai đoạn sau.

Hệ thống tông môn gồm cấp bậc đệ tử, cống hiến, nhiệm vụ, kho tàng, linh mạch, thủ sơn, tranh tài nguyên, trưởng lão NPC và khả năng người chơi thăng chức. Tông môn phải cho lợi ích xã hội và nội dung, không chỉ là buff chỉ số.

### 6.7. NPC, quái và thế giới sống

- NPC bán hàng, thợ rèn, luyện đan sư, trưởng thôn, người dân đi đường, thương nhân di chuyển giữa các thôn.
- NPC có lịch trình ngày/đêm đơn giản, tin đồn và phản ứng theo danh tiếng người chơi.
- **Yêu thú:** sống theo lãnh thổ, thời tiết và linh khí; có thể săn, thuần hóa hoặc tránh.
- **Ma vật/ma tu:** phục kích, cướp cơ duyên, xuất hiện mạnh hơn vào ban đêm hoặc nơi âm khí dày.
- **Thú thường:** tài nguyên, nhiệm vụ tân thủ và làm thế giới có sức sống.
- Boss cần cơ chế rõ ràng: phá trận, né lôi, đánh điểm yếu, bảo vệ NPC hoặc tranh đoạt linh bảo.

### 6.8. Kinh tế và tụ bảo các

- Tiền tệ chính: linh thạch. Tài nguyên quý hiếm không nên mua trực tiếp bằng tiền thật.
- Nguồn vào: nhiệm vụ, săn quái, bí cảnh, luyện đan/luyện khí, bán vật phẩm.
- Nguồn ra: sửa pháp khí, mua đan dược, phí đấu giá, nâng động phủ, trận pháp, dịch chuyển, cống hiến tông môn.
- Tụ bảo các: đấu giá vật phẩm hiếm theo phiên, có phí và lịch sử giá; chợ người chơi cho vật phẩm thường.
- Mọi giao dịch phải chống nhân bản, rửa vật phẩm và lạm phát ngay từ thiết kế dữ liệu.

---

## 7. Thế giới và nội dung MVP

### Ba zone đầu tiên

1. **Thanh Khê Thôn** — nơi bắt đầu, NPC, cửa hàng, nhiệm vụ tân thủ, quái yếu, cấm bay thấp trong thôn.
2. **Vân Sơn Tông / sơn môn** — gia nhập tông môn hoặc chọn tán tu, học công pháp, luyện đan, tranh tài nguyên nhỏ.
3. **Biển Mây Bí Cảnh** — đảo lơ lửng, yêu thú bay, cơ duyên, boss tổ đội, nơi đột phá Trúc Cơ/Kết Đan.

### HUD

- Tên địa điểm hiện tại.
- La bàn và heading.
- Trạng thái: đứng, chạy, khinh công, ngự kiếm, tăng tốc, thiền định, độ kiếp.
- Tốc độ bay, độ cao, quãng đường.
- Nhãn đích và khoảng cách trong scene.
- Thanh máu, linh lực, tu vi và cảnh giới.
- Cảnh báo thiên tượng/cơ duyên gần đó nhưng không chỉ điểm quá lộ liễu.

### Camera

- Mặc định góc nhìn thứ ba sau nhân vật.
- Phím đổi camera: thứ ba gần, thứ ba xa khi bay, thứ nhất.
- Góc nhìn thứ nhất/WebXR để giai đoạn sau, có cài đặt chống say: giảm rung, vignette khi tăng tốc, tắt head-bob.
- Khi bay, camera lùi xa và FOV tăng nhẹ theo tốc độ; khi đáp, camera trở lại mượt.

---

## 8. Quy trình sản xuất asset và nội dung

```mermaid
flowchart LR
    A[Ý tưởng / brief] --> B[Concept & moodboard]
    B --> C[Model / animation / hiệu ứng]
    C --> D[Tối ưu GLB, texture, LOD]
    D --> E[Gắn dữ liệu game<br/>chỉ số, kỹ năng, nhiệm vụ]
    E --> F[Đưa vào zone thử nghiệm]
    F --> G[QA hiệu năng & gameplay]
    G --> H[Phát hành nội dung]
    H --> I[Đo dữ liệu & cân bằng lại]
```

Quy tắc asset:

- Một nhân vật nam và một nhân vật nữ dùng chung khung xương/animation càng nhiều càng tốt.
- Trang phục, tóc, vũ khí, phi kiếm tách module để thay đổi ngoại hình.
- Nhà, cây, đá, cổng, đèn, bàn ghế làm thành bộ kit tái sử dụng.
- Ưu tiên phong cách stylized sạch, ít polygon, màu pastel lạnh và điểm nhấn đỏ/vàng/cyan như cảm hứng ban đầu.
- Kiểm tra bản quyền mọi model, nhạc, font và hình ảnh. Ghi nguồn asset vào một bảng riêng ngay từ đầu.

---

## 9. Cách tổ chức công việc

### Nếu làm một mình với AI

- Huynh giữ vai trò chủ dự án: chốt phạm vi, chơi thử, quyết định cảm giác và nội dung.
- AI hỗ trợ kiến trúc, code, tài liệu, dữ liệu mẫu, kiểm thử và tối ưu.
- Mỗi tuần chỉ có 1 mục tiêu chơi được. Ví dụ: “tuần này đáp xuống đảo không xuyên đất” thay vì “làm xong hệ thống tông môn”.
- Dùng Git, nhánh tính năng, bản build thử và ghi lại quyết định thiết kế.
- Không thêm hệ thống mới khi hệ thống cũ chưa qua kiểm thử chơi.

### Khi có thêm người

| Vai trò | Trách nhiệm chính |
|---|---|
| Game designer | GDD, cảnh giới, công pháp, nhiệm vụ, cân bằng |
| Client developer | Three.js, camera, combat, HUD, hiệu ứng |
| Server developer | Online, database, kinh tế, chống gian lận |
| 3D artist/animator | Nhân vật, thế giới, quái, animation |
| UI/UX designer | HUD, túi đồ, tông môn, cửa hàng |
| QA/community | Kiểm thử, phản hồi, sự kiện, hỗ trợ người chơi |

---

## 10. Kiểm thử và chỉ số cần đo

- FPS trung bình và FPS thấp nhất theo zone/thiết bị.
- Thời gian tải vào game và tải zone.
- Tỉ lệ người chơi hoàn thành nhiệm vụ đầu, đạt Trúc Cơ, quay lại ngày hôm sau.
- Thời gian trung bình để lên mỗi tầng/cảnh giới.
- Nguồn vào/ra của linh thạch và vật phẩm hiếm.
- Số lần chết, thất bại đột phá, bỏ game tại từng nhiệm vụ.
- Độ trễ mạng, mất kết nối, lỗi đồng bộ và giao dịch thất bại.

Không dùng chỉ số để ép người chơi cày vô hạn. Mục tiêu là biết chỗ nào vui, chỗ nào tắc và chỗ nào kinh tế bắt đầu vỡ.

---

## 11. Kiếm tiền lành mạnh

- Ngoại hình nhân vật, phi kiếm, hiệu ứng ngự kiếm, động phủ, thú cưỡi trang trí.
- Thẻ mùa theo chương truyện với phần thưởng chủ yếu là cosmetic và tiện ích giới hạn.
- Không bán trực tiếp cảnh giới, tu vi hoặc vật phẩm mạnh nhất.
- Tránh lootbox mờ ám; nếu có vật phẩm ngẫu nhiên phải công khai tỉ lệ và tuân thủ pháp luật nơi phát hành.

---

## 12. Rủi ro lớn nhất và cách tránh

| Rủi ro | Cách tránh |
|---|---|
| Phạm vi quá lớn, làm mãi không ra bản chơi được | Khóa MVP 3 zone, tới Kết Đan, ít hệ thống nhưng hoàn chỉnh |
| Bay đẹp trong demo nhưng combat/nhiệm vụ nhàm | Vertical slice 30–45 phút trước khi làm online lớn |
| Online viết lại toàn bộ | Thiết kế server authoritative và dữ liệu nhân vật từ giai đoạn prototype |
| Asset quá nặng, máy yếu không chơi được | Ngân sách polygon/texture, LOD, instancing, Graphics Low/Auto/High |
| Kinh tế vỡ, nhân bản vật phẩm | Transaction phía server, log giao dịch, nguồn ra tài nguyên rõ ràng |
| Gian lận tốc độ/sát thương | Server kiểm tra hành động, không tin client |
| Nội dung cạn nhanh | Cơ duyên, bí cảnh biến đổi, sự kiện tông môn, chương truyện theo mùa |
| Pay-to-win làm mất cộng đồng | Bán cosmetic/tiện ích, không bán tu vi và sức mạnh tối thượng |

---

## 13. Việc làm trong 14 ngày đầu

1. Chốt tên tạm thời, người chơi mục tiêu và nền tảng ưu tiên desktop web.
2. Viết GDD một trang: USP, vòng lặp, MVP, điều không làm.
3. Chốt bảng cảnh giới và khả năng mở khóa tới Kết Đan.
4. Làm moodboard: nhân vật, thôn, tông môn, biển mây, HUD.
5. Prototype một đảo, nhân vật placeholder, đi/chạy/nhảy/bay/đáp.
6. Thêm HUD địa điểm, la bàn, heading, tốc độ, độ cao, khoảng cách đích.
7. Cho ít nhất 3 người chơi thử cảm giác bay và ghi lại điểm khó chịu.
8. Chỉ khi bay đã sướng mới bắt đầu combat và nhiệm vụ.

---

## 14. Quyết định cần chốt trước khi code lớn

1. Ưu tiên desktop web trước hay mobile ngay từ đầu?
2. Phong cách nhân vật: anime stylized, bán tả thực hay chibi nhẹ?
3. Combat thiên về hành động thao tác hay chọn mục tiêu dùng kỹ năng?
4. PvP có từ Alpha hay chỉ PvE/tổ đội trước?
5. Người chơi tự lập tông môn từ đầu hay gia nhập tông môn NPC trước?
6. Mức độ mất mát khi chết/thất bại đột phá: nhẹ, trung bình hay hardcore?
7. Kiếm tiền bằng cosmetic, thẻ mùa hay mua bản mở rộng?

Khuyến nghị mặc định của đệ: **desktop web trước, anime stylized, combat hành động nhẹ, PvE/tổ đội trước, tông môn NPC trước, mất mát trung bình, kiếm tiền bằng cosmetic/thẻ mùa.**
