// Đường dẫn ảnh chia sẻ tự vẽ của bài kiến thức (route app/og/kien-thuc/[slug]). Tách riêng để trang không phải nạp next/og + font.
export const ogUrl = (slug: string) => `/og/kien-thuc/${encodeURIComponent(slug)}`
