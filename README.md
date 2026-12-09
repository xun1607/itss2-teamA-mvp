# Bữa trưa kịp giờ — MVP team A

Web app thử nghiệm cho sinh viên HUST, xây theo dải A1:N36 của tab "MVP(Phase2)開発進捗管理シートA". Gồm: tính quỹ giờ, gợi ý quán về kịp, phương án dự phòng, lưu nhu cầu, review phù hợp và đăng/đọc review.

## Chạy trên Windows PowerShell

Mở **hai cửa sổ PowerShell**:

Cửa sổ 1 — API:
```powershell
cd D:\2026.1\ITSS2\backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Cửa sổ 2 — giao diện:
```powershell
cd D:\2026.1\ITSS2\frontend
npm install
npm run dev
```

Mở URL mà Vite in ra, thường là http://localhost:5173. API ở http://localhost:8000/docs.

## Dữ liệu và giới hạn MVP

- Tên quán, món, giá, thời gian đi/chờ/ăn/về hiện là **dữ liệu mô phỏng** để kiểm chứng luồng. Chưa có GPS, bản đồ, tình trạng đông hoặc thời gian chờ trực tiếp.
- Các review được gắn nhãn "Review mô phỏng". Review người dùng nhập được lưu vào `backend/data/mvp.db`.
- Hồ sơ định danh bằng tên dùng thử, chưa có tài khoản hoặc xác thực. Không nhập dữ liệu nhạy cảm.
- Khi người dùng đổi vị trí hoặc tăng thời gian chờ, danh sách được làm trống rồi tính lại từ đồng hồ hiện tại.
- Bản A chưa thể hoàn thành bước so sánh A/B cho tới khi có bản B.

### Quy ước dữ liệu và cách tính phương án

- Danh mục hiện có 4 quán mẫu với đủ mã/tên, món, nhóm món, giá VND, phút đi từ 7 vị trí, phút chờ, phút ăn và phút về 3 điểm quay lại. Đây là dữ liệu mô phỏng, chưa được Quan hoặc quán xác nhận; không dùng để khẳng định giá hay thời gian thực tế.
- Thời gian đi là từ vị trí đang chọn đến quán; thời gian về là từ quán đến điểm quay lại. Hai chiều được ước lượng riêng, không tự giả định bằng nhau. Thời gian chờ gồm mức chờ mẫu cộng số phút chờ thêm do người dùng nhập, chỉ áp dụng cho quán được chọn là đông hơn.
- Tổng phút = đi + chờ mẫu + chờ thêm + ăn + về + đệm. Giờ về dự kiến = thời điểm tính trên máy chủ (múi giờ Việt Nam) + tổng phút. Chỉ hiện phương án có giờ về không muộn hơn giờ cần quay lại; đúng bằng giờ hạn vẫn hợp lệ.
- API từ chối địa điểm ngoài danh mục, giờ đã qua, giờ sai định dạng, đệm ngoài 0–60 phút, chờ thêm ngoài 0–180 phút và mức chi không dương. Khi đổi quán dự phòng, hệ thống tính lại từ vị trí đang chọn và thời điểm hiện tại; nếu quán mới không còn về kịp thì báo rõ. Dữ liệu mẫu được kiểm tra tính đầy đủ khi API khởi động.

## Kiểm tra

```powershell
cd D:\2026.1\ITSS2\frontend
npm run build
```

