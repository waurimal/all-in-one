import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "All-in-One | 서·논술형 수행평가 채점 · 학생부 초안 스튜디오",
  description:
    "초·중·고 교사를 위한 2022 개정 성취기준 검색, 루브릭 설계, 브라우저 로컬 PDF 분할·드래그 마스킹, 표본 캘리브레이션 멀티모달 채점, 인쇄용 피드백 카드 PDF 및 NEIS 학생부 초안 작성 서비스",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
