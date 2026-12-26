// Chữ giới thiệu riêng của ba trang chủ đề (/chu-de/stem, /chu-de/iot, /chu-de/ai).
// Danh sách bài, công thức build, sản phẩm lấy từ API /api/kb/topics (lọc theo tag, đủ 4 bài mới mở trang).
export interface TopicText { title: string; description: string; lead: string; intro: string[] }

export const TOPICS: Record<string, TopicText> = {
  stem: {
    title: 'STEM với ESP32: học qua việc tự làm thiết bị',
    description: 'Lộ trình học STEM bằng mạch ESP32 cho người mới: bài kiến thức xếp từ dễ đến khó, công thức build và linh kiện cần dùng.',
    lead: 'Học khoa học, kỹ thuật và lập trình bằng cách làm ra một món đồ chạy được.',
    intro: [
      'STEM là cách học gộp khoa học, công nghệ, kỹ thuật và toán vào cùng một việc cụ thể. Với mạch ESP32, việc đó có thể là một chiếc đèn đổi màu, một xe robot hai bánh hay một máy cho cá ăn. Bạn đo điện áp, tính dòng điện, nối dây, viết vài dòng lệnh rồi nhìn kết quả ngay trên bàn. Khi thiết bị không chạy, bạn phải tìm nguyên nhân, và đó là lúc học được nhiều nhất.',
      'Trang này dành cho học sinh, phụ huynh, thầy cô và người lớn mới bắt đầu. Bạn không cần biết lập trình trước: có thể nạp firmware có sẵn để thấy thiết bị hoạt động, sau đó mới tìm hiểu bên trong. Trẻ nhỏ nên có người lớn ngồi cùng khi dùng mỏ hàn, pin hoặc nguồn ngoài.',
      'Các bài bên dưới xếp từ cơ bản đến nâng cao. Hãy đọc lần lượt phần cơ bản, làm thử một công thức build không cần hàn, rồi chuyển sang những bài có viết code. Mỗi bài đều ghi độ khó và thời gian đọc để bạn chọn cho vừa buổi học.',
    ],
  },
  iot: {
    title: 'IoT với ESP32: thiết bị kết nối Wi-Fi tự làm',
    description: 'Tự làm thiết bị IoT bằng ESP32: kết nối Wi-Fi, đọc cảm biến, điều khiển từ điện thoại. Bài xếp từ dễ đến khó kèm công thức build.',
    lead: 'Cho đồ vật đo đạc, gửi dữ liệu và nhận lệnh qua mạng.',
    intro: [
      'IoT (Internet vạn vật) là những đồ vật có kết nối mạng: trạm thời tiết báo nhiệt độ phòng, đồng hồ tự lấy giờ, đèn bật tắt từ điện thoại. ESP32 hợp với việc này vì có sẵn Wi-Fi trong chip, giá thấp và chạy được bằng cổng sạc USB thông thường.',
      'Một thiết bị IoT thường có ba phần. Phần thứ nhất là cảm biến hoặc nút bấm để nhận thông tin. Phần thứ hai là mạch ESP32 xử lý và kết nối mạng. Phần thứ ba là nơi hiển thị hoặc điều khiển, ví dụ màn hình nhỏ hay trang web mở trên điện thoại. Hiểu ba phần này, bạn sẽ đọc được hầu hết sơ đồ trên mạng và biết nên kiểm tra chỗ nào khi có lỗi.',
      'Người mới hay vướng ở Wi-Fi 2,4 GHz, nguồn yếu và địa chỉ cảm biến, nên lộ trình bên dưới bắt đầu bằng phần nền tảng rồi mới tới việc tiết kiệm pin và cập nhật từ xa. Khi đặt thiết bị trong nhà, hãy đổi mật khẩu mặc định và không mở nó thẳng ra Internet. Với điện lưới 220 V, hãy dùng thiết bị đạt chuẩn và nhờ thợ điện.',
    ],
  },
  ai: {
    title: 'AI trên ESP32: tự làm trợ lý và robot biết nói',
    description: 'Tự làm trợ lý AI, robot biết nói bằng ESP32: micro, loa, màn hình, máy chủ AI. Lộ trình từ dễ đến khó, công thức build và linh kiện.',
    lead: 'Làm một thiết bị biết nghe, biết trả lời, và hiểu nó hoạt động ra sao.',
    intro: [
      'Một robot AI tự làm nghe có vẻ khó, nhưng phần cứng khá gọn: một mạch ESP32, một micro, một loa và thường có thêm màn hình nhỏ. ESP32 không tự chạy mô hình ngôn ngữ lớn. Nó thu giọng nói, gửi lên máy chủ qua Wi-Fi, nhận câu trả lời rồi phát ra loa. Vì thế thiết bị cần có mạng để trò chuyện.',
      'Người mới nên bắt đầu với firmware có sẵn như XiaoZhi: nối đúng dây, nạp ngay trên trình duyệt, cài Wi-Fi rồi nói thử. Khi đã nghe được câu trả lời đầu tiên, bạn đổi giọng nói, tính cách, thêm nét mặt trên màn hình hoặc cử động bằng servo. Nếu mua mạch mới cho dự án AI, hãy ưu tiên ESP32-S3 có PSRAM vì phần âm thanh và hình ảnh cần nhiều bộ nhớ.',
      'Các bài dưới đây đi từ việc chọn mạch, nối micro và loa đến cách ghép thành robot hoàn chỉnh. AI có thể trả lời sai, vì vậy đừng dùng nó thay cho lời khuyên y tế, pháp lý hay an toàn. Nếu thiết bị dành cho trẻ em, người lớn nên cài đặt và thử trước, đồng thời cho trẻ biết giọng nói được gửi lên máy chủ để xử lý.',
    ],
  },
}
