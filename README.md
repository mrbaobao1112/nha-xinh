# Nhà Xinh

Game xây nhà chạy trên trình duyệt: nhận đơn của khách, xây trong ngân sách và thời gian, rồi vào tham quan nhà bằng góc nhìn thứ nhất.

## Chơi

Mở `index.html` bằng trình duyệt (Chrome, Edge, Firefox). Không cần cài gì.

Nếu bật GitHub Pages cho repo này (Settings, Pages, nhánh `main`, thư mục gốc) thì chơi được qua link công khai.

## Hình ảnh

Căn nhà, đồ đạc và khu vườn là hình 3D mềm, vẽ ngay trên trình duyệt (`world3d.js`). Có hai kiểu nhà, **Hiện đại** và **Mái Nhật**, đổi ở màn hình chính hoặc trong lúc xem nhà; game nhớ kiểu đã chọn. Lúc đang xoay hoặc kéo, game vẽ nhanh ở độ nét thấp hơn; khi khung hình đứng yên, bóng đổ mềm dần hiện ra. Các nút và bảng nằm trong `ui.js` và `ui.css`. Trình duyệt không có WebGL thì game tự dùng hình phẳng (thử bằng `?flat=1`).

**Đồ đã đặt:** chạm hoặc nhấp vào món đồ để chọn, giữ và kéo để dời đi chỗ khác, hoặc bấm Xoay, Cất đi. Dời đồ không tốn tiền, Z hoàn tác cả lần dời. Nút bàn tay để kéo khung nhìn mà không đặt gì.

## Điều khiển

Xem `BRIEF.md` (mục Controls). Tóm tắt: chuột hoặc phím mũi tên để đặt đồ, Q/E xoay góc nhìn, R xoay đồ, Z hoàn tác, Tab đổi tầng, Enter nộp nhà, T vào tham quan (WASD đi, chuột nhìn, E dùng, F cầm, L ngày/đêm).

**Khách gọi điện:** mỗi đơn, khi xây được khoảng nửa bản vẽ (hoặc đã qua 40% thời gian), khách gọi nhờ thêm một món (tủ áo, kệ sách, tủ lạnh hoặc tivi) trong 50 giây. Đặt món đó trong phòng kín kịp giờ thì được cộng ngân sách bằng giá món đồ thêm 200. Bỏ qua thì không mất gì; gỡ món đó ra thì mất phần thưởng. Món khách nhờ có chấm cam trong khay đồ; chạm vào thẻ khách gọi để chọn ngay món đó.

**Khách lạ (phím K):** chuỗi khách ngẫu nhiên không có điểm dừng, không có bản vẽ nên tự thiết kế. Mỗi khách có yêu cầu riêng và một tình huống: gỗ khan hiếm, chợ đồ cũ giảm giá, khách vội, nhà nhỏ, hoặc mê màu sắc. Càng về sau càng nhiều yêu cầu và ngân sách sát hơn. Khách chấm 0 sao thì hết lượt; game giữ kỷ lục số khách liên tiếp. Bấm J để chơi tiếp lượt đang dở.

**Ban đêm:** khi tham quan, bấm L (điện thoại: nút Ban đêm) để đổi ngày và đêm.

**Lưu game:** game tự lưu nhà đang xây, thời gian còn lại, số sao và kỷ lục sao từng đơn trong trình duyệt của máy đang chơi. Mở lại game rồi bấm C (đơn hàng) hoặc V (xây tự do) để chơi tiếp. Đổi máy, đổi trình duyệt hoặc xóa dữ liệu trình duyệt thì không còn bản lưu. Thêm `?manual=1` thì game không đọc và không ghi bản lưu.

**Xây tay (bản thử):** vẽ tường ở góc chéo rồi bấm H. Bạn bước ra bãi đất ở góc nhìn thứ nhất: F lấy ván ở đống gỗ, nhìn xuống ô vàng rồi F để đặt, E hoặc nhấp chuột gõ búa thì ván thành tường (3 nhát) hoặc sàn (2 nhát). C đổi loại ván: tường, sàn, cửa ra vào, cửa sổ, cửa sổ lớn; ô màu trong bản vẽ tự nhận đúng loại. Mỗi loại là một vật khác nhau trong tay: ván tường, tấm sàn, cánh cửa, khung cửa sổ (ở đống gỗ bấm C chọn loại rồi F lấy; ô màu nào cần đúng loại đó). Cửa và cửa sổ lắp vào đoạn tường đã xây (nhìn vào tường rồi F, gõ 2 nhát). Trong đơn hàng, giờ chạy khi xây tay, Enter nộp nhà, và phần bản vẽ chưa thi công không được tính. X gỡ tường, bóc sàn hoặc tháo cửa (chỗ đó lại thành tường). Đặt thêm ngoài bản vẽ thì tốn tiền và ghi vào nhà (Z ở góc chéo hoàn tác). Nội thất: đến thùng "kho đồ" (nắp tím), F lấy món (F lần nữa để đổi món khác), R xoay, nhìn xuống ô tím trong bản vẽ rồi F để đặt (miễn phí vì đã tính trong bản vẽ); đặt ra ngoài bản vẽ thì tốn tiền. X dỡ món đồ đang nhìn. Cầu thang cũng bê từ kho đồ (R xoay hướng lên). Đi lên cầu thang thì sang tầng 2: ván và đồ trong tay mang theo, tầng 2 chỉ xây trên chỗ tầng 1 đã có tường hoặc phòng, và đứng trên đoạn dốc cầu thang để lát sàn ra phía trước. Đầu cầu thang tầng 2 có sẵn một đống ván nhỏ để lấy thêm. Ở tầng 2, nhảy (Space) qua mép sàn để rơi xuống tầng 1.

Chơi được trên điện thoại và máy tính bảng (xoay ngang): nút trên màn hình, chạm để đặt, hai ngón để dịch và phóng to, cần điều khiển khi tham quan.

## Chỉnh số liệu

Giá đồ, ngân sách, thời gian và các thông số khác nằm trong `config.js`.

## Thư viện

`vendor/three.js` là three.js 0.186.1 (MIT). Phông chữ Nunito (OFL) nằm trong `assets/font/`. Xem `assets/provenance.yaml`.
