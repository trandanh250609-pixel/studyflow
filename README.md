# StudyFlow — Website học tập đa AI

## Tính năng
- Giao diện responsive cho máy tính và điện thoại, tông xanh lá - trắng.
- Giao diện 7 ngôn ngữ: Việt, Anh, Trung giản thể, Trung phồn thể Đài Loan, Hàn, Nhật, Đức.
- Chọn nhà cung cấp AI ngay trên thanh công cụ: Google Gemini, DeepSeek, Anthropic Claude, Groq hoặc OpenAI.
- Tạo câu hỏi trắc nghiệm 4 lựa chọn, đúng/sai, trả lời ngắn và tự luận từ tài liệu.
- Chấm bài bằng AI, nhận xét lỗi sai và đáp án tham khảo.
- Đọc PDF, DOCX, PPTX, TXT, Markdown và ảnh JPG/PNG/WebP (OCR) ngay trên trình duyệt.
- Luyện tập, đảo câu hỏi/đáp án, giới hạn số câu và đếm ngược tùy chọn.
- Phát video/nhạc YouTube bằng cách dán link.
- Lưu tài liệu và câu hỏi trong localStorage của trình duyệt.

## Yêu cầu
- Node.js 18 trở lên.
- Ít nhất một API key của nhà cung cấp AI. Để dùng bộ chọn đầy đủ cả 5 AI, cấu hình cả 5 key.
- Kết nối Internet để máy chủ gọi API và trình duyệt tải thư viện PDF/DOCX/OCR từ CDN.

## Cài đặt trên máy tính hoặc máy chủ
1. Giải nén dự án.
2. Chạy `npm install`.
3. Sao chép `.env.example` thành `.env`.
4. Điền API key vào các biến tương ứng (xem bảng bên dưới).
5. Chạy `npm start`.
6. Mở `http://localhost:3000`.

## API keys và trang lấy key
| Nhà cung cấp | Biến môi trường | Trang tạo API key |
|---|---|---|
| Google Gemini | `GEMINI_API_KEY` | https://aistudio.google.com/api-keys |
| DeepSeek | `DEEPSEEK_API_KEY` | https://platform.deepseek.com/api_keys |
| Anthropic Claude | `ANTHROPIC_API_KEY` | https://platform.claude.com/settings/keys |
| Groq | `GROQ_API_KEY` | https://console.groq.com/keys |
| OpenAI | `OPENAI_API_KEY` | https://platform.openai.com/api-keys |

Chỉ cần cấu hình nhà cung cấp bạn muốn dùng. Mỗi nhà cung cấp có chính sách giá, hạn mức và điều kiện thanh toán riêng; có API key không đồng nghĩa API được miễn phí.

## Tên model mặc định
Có thể thay đổi model bằng các biến môi trường:
- `GEMINI_MODEL` mặc định `gemini-3.8-flash`
- `DEEPSEEK_MODEL` mặc định `deepseek-flash`
- `CLAUDE_MODEL` mặc định `claude-sonnet-4-6`
- `GROQ_MODEL` mặc định `openai/gpt-oss-120b`
- `OPENAI_MODEL` mặc định `gpt-4.1-mini`

Nhà cung cấp có thể thay đổi model hoặc quyền truy cập theo thời gian. Nếu model mặc định không còn khả dụng với tài khoản của bạn, hãy đổi biến model tương ứng thành model đang được nhà cung cấp hỗ trợ.

`DEFAULT_AI_PROVIDER` chọn AI mặc định (`gemini`, `deepseek`, `claude`, `groq`, `openai`). Nếu giá trị mặc định chưa có key, giao diện sẽ tự chọn nhà cung cấp đã cấu hình đầu tiên.

## Triển khai bằng Render
1. Đưa toàn bộ source code lên GitHub.
2. Trên Render, chọn **New + → Web Service**, kết nối repository.
3. Runtime: **Node**.
4. Build Command: `npm install`.
5. Start Command: `npm start`.
6. Trong mục **Environment**, thêm các key cần dùng (ví dụ `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`...). Thêm `DEFAULT_AI_PROVIDER=gemini` nếu muốn Gemini được chọn mặc định.
7. Deploy. Khi có ít nhất một key hợp lệ, bộ chọn AI trên thanh công cụ sẽ hiện nhà cung cấp tương ứng.

## Bảo mật
- Tuyệt đối không đưa API key vào `public/app.js`, HTML, hoặc gửi key từ trình duyệt.
- Chỉ lưu API key trong `.env` trên máy riêng hoặc Environment Variables của Render.
- Không tải file `.env` lên GitHub. `.env.example` chỉ là mẫu rỗng.
- Nếu website công khai cho nhiều người, cần bổ sung đăng nhập, giới hạn lượt gọi, quota theo người dùng, chống lạm dụng và chính sách quyền riêng tư trước khi chia sẻ rộng rãi.

## Lưu ý
- Chọn AI trên thanh công cụ chỉ chọn nhà cung cấp cho lần tạo câu hỏi/chấm bài tiếp theo; API key không được lưu trong trình duyệt.
- Phiên bản này chưa tự động chuyển sang AI dự phòng nếu nhà cung cấp đang chọn gặp lỗi. Người dùng có thể chọn AI khác trong danh sách.
- Dữ liệu tài liệu/câu hỏi hiện lưu trong localStorage của từng trình duyệt, chưa đồng bộ đám mây giữa các thiết bị.
- File được trích xuất văn bản trên trình duyệt. OCR ảnh dùng Tesseract; chất lượng phụ thuộc độ rõ ảnh.
- AI có thể mắc lỗi; hãy đối chiếu đáp án với tài liệu hoặc giáo viên, nhất là với bài kiểm tra quan trọng.
