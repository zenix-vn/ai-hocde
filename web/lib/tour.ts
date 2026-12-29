// Nội dung hướng dẫn cho người mới (components/Tour.tsx): các mục đích và điểm cần chỉ ở từng trang.

export interface TourHave { shop: boolean; chat: boolean; lessons: boolean; articles: boolean; parts: boolean; builds: boolean; community: string }
export interface Goal { id: string; icon: string; title: string; desc: string; href?: string; chat?: string; ask?: string; options?: Goal[] }
/** at: selector CSS. Phần tử không có trên trang thì bước đó tự bỏ qua. */
export interface Step { at: string; title: string; text: string }

type Maybe = Goal | false | '' | undefined

export function tourGoals(h: TourHave): Goal[] {
  const group = (g: Goal, options: Maybe[]): Goal | false => {
    const list = options.filter(Boolean) as Goal[]
    // Chỉ còn một lựa chọn thì đi thẳng, không hỏi thêm.
    return list.length > 1 ? { ...g, options: list } : list.length === 1 && { ...g, href: list[0].href, chat: list[0].chat }
  }
  return ([
    group({ id: 'hoc', icon: 'book', title: 'Học kiến thức', desc: 'Lập trình, điện tử, ESP32 cho người mới', ask: 'Bạn muốn học theo cách nào?' }, [
      h.lessons && { id: 'khoa', icon: 'terminal', title: 'Học lập trình từ đầu', desc: 'Từng bài theo thứ tự, có mã nguồn và bài tập', href: '/hoc-lap-trinh' },
      h.articles && { id: 'bai', icon: 'book', title: 'Đọc từng chủ đề', desc: 'Bài ngắn về mạch, màn hình, cảm biến, nguồn điện', href: '/kien-thuc' },
      h.parts && { id: 'linh-kien', icon: 'chip', title: 'Tra cứu linh kiện', desc: 'Thông số, sơ đồ chân, cách nối với ESP32', href: '/linh-kien' },
    ]),
    h.builds && { id: 'lam', icon: 'cube', title: 'Tự làm một sản phẩm', desc: 'Đồng hồ, đèn LED, trợ lý AI, HUD cho xe…', href: '/tu-build' },
    h.shop && group({ id: 'mua', icon: 'cart', title: 'Mua sản phẩm', desc: 'Kit, mạch, màn hình và phụ kiện', ask: 'Bạn đã biết cần mua gì chưa?' }, [
      { id: 'xem', icon: 'box', title: 'Xem cửa hàng', desc: 'Chọn theo danh mục hoặc theo mạch đang có', href: '/cua-hang' },
      h.chat && { id: 'tu-van', icon: 'chat', title: 'Chưa, cần tư vấn', desc: 'Kể nhu cầu và ngân sách, trợ lý AI gợi ý món phù hợp', chat: 'Mình cần tư vấn chọn sản phẩm. Mình muốn dùng để: ' },
    ]),
    { id: 'nap', icon: 'bolt', title: 'Nạp firmware cho mạch đang có', desc: 'Nạp ngay trên trình duyệt, không cài phần mềm', href: '/firmware' },
    group({ id: 'ho-tro', icon: 'help', title: 'Cần hỗ trợ', desc: 'Đơn hàng, lỗi khi nạp, hỏi cách dùng', ask: 'Bạn cần giúp việc gì?' }, [
      h.shop && { id: 'don', icon: 'receipt', title: 'Tra cứu đơn hàng', desc: 'Xem đơn đã đặt đang ở đâu', href: '/tra-cuu-don-hang' },
      { id: 'cach-nap', icon: 'book', title: 'Hướng dẫn nạp firmware', desc: 'Từng bước và cách sửa lỗi hay gặp', href: '/huong-dan/nap-firmware' },
      h.chat && { id: 'chat', icon: 'chat', title: 'Hỏi trợ lý AI', desc: 'Mô tả lỗi, nhận cách kiểm tra ngay', chat: 'Mình đang gặp vấn đề: ' },
      h.community && { id: 'nhom', icon: 'users', title: 'Hỏi trong nhóm Facebook', desc: 'Đăng ảnh mạch để mọi người xem giúp', href: h.community },
    ]),
    { id: 'tham-quan', icon: 'navigate', title: 'Xem trang này có gì', desc: 'Đi một vòng ngắn quanh trang chủ', href: '/' },
  ] as Maybe[]).filter(Boolean) as Goal[]
}

export const STEPS: Record<string, Step[]> = {
  '/': [
    { at: '.topbar .nav-search', title: 'Tìm nhanh', text: 'Gõ tên mạch, linh kiện hoặc sản phẩm. Kết quả gồm cả bài viết, firmware và hàng trong shop.' },
    { at: '.topbar .burger, #mainmenu', title: 'Menu chính', text: 'Mọi khu của trang nằm ở đây: cửa hàng, firmware theo mạch, hướng dẫn.' },
    { at: '#cua-hang .cat-tiles, #cua-hang .shelf', title: 'Cửa hàng', text: 'Kit và linh kiện đã kiểm tra, có hướng dẫn tiếng Việt đi kèm.' },
    { at: '#chon-mach .boards', title: 'Đã có mạch?', text: 'Chọn đúng mạch của bạn để xem firmware và nạp ngay trên trình duyệt.' },
    { at: '#tu-hoc .ls-home, #tu-hoc .sec-row', title: 'Học và tự làm', text: 'Bài học, kiến thức nền và công thức làm sản phẩm từng bước.' },
  ],
  '/hoc-lap-trinh': [
    { at: '.ls-progress', title: 'Bắt đầu ở đây', text: 'Trang nhớ bạn học tới bài nào. Lần sau quay lại, bấm nút này để học tiếp.' },
    { at: '.ls-list', title: 'Học theo thứ tự', text: 'Bài sau dùng lại mạch và kiến thức của bài trước. Mỗi bài có sơ đồ nối dây và mã nguồn.' },
    { at: '#linh-kien .bi-list', title: 'Đồ cần chuẩn bị', text: 'Danh sách cho cả khoá. Bài 1 chưa cần linh kiện nên bạn cứ học thử trước khi mua.' },
  ],
  '/kien-thuc': [
    { at: '.page-head .toc', title: 'Chọn chủ đề', text: 'Lọc bài theo mạch, màn hình, cảm biến, nguồn điện…' },
    { at: '.shop-bar', title: 'Tìm theo từ khoá và độ khó', text: 'Mới bắt đầu thì chọn độ khó Cơ bản.' },
    { at: '.kb-card', title: 'Mở bài để đọc', text: 'Mỗi bài ghi rõ độ khó và số phút đọc.' },
  ],
  '/linh-kien': [
    { at: '.page-head .toc', title: 'Chọn loại linh kiện', text: 'Mạch, màn hình, cảm biến, nguồn, động cơ…' },
    { at: '.kb-part', title: 'Mở để xem chi tiết', text: 'Trong mỗi trang có thông số, cách nối với ESP32 và lưu ý cho người mới.' },
  ],
  '/tu-build': [
    { at: '.bf-goals', title: 'Bạn muốn làm gì?', text: 'Chọn mục tiêu, kỹ năng hàn và ngân sách. Công thức phù hợp hiện ngay bên dưới.' },
    { at: '.bf .kb-build, .kb-build', title: 'Mở công thức', text: 'Có danh sách linh kiện, chi phí ước tính và các bước làm.' },
    { at: '.bf-ai', title: 'Có ý tưởng riêng?', text: 'Mô tả bằng lời, AI gợi ý linh kiện và cách làm.' },
  ],
  '/cua-hang': [
    { at: '.page-head .toc', title: 'Chọn danh mục', text: 'Bấm một nhóm để chỉ xem loại hàng đó.' },
    { at: '.shop-bar', title: 'Lọc theo mạch đang có', text: 'Chọn mạch của bạn để tìm món dùng được với nó.' },
    { at: '.pcard', title: 'Mở sản phẩm', text: 'Xem ảnh, thông số, phân loại và phụ kiện đi kèm trước khi đặt.' },
  ],
  '/firmware': [
    { at: '.finder-bar', title: 'Tìm mạch của bạn', text: 'Gõ tên in trên mạch, hoặc lọc theo chip.' },
    { at: '.bcard', title: 'Chọn đúng mạch và màn hình', text: 'Mở mạch, chọn firmware rồi bấm Kết nối & nạp.' },
    { at: '.flash-box', title: 'Kiểm tra trình duyệt', text: 'Chỗ này cho biết trình duyệt của bạn có nạp được không, kèm hướng dẫn cho lần đầu.' },
  ],
}
