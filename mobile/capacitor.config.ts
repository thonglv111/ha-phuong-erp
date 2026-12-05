import type { CapacitorConfig } from '@capacitor/cli';

// Địa chỉ ERP mà app nạp. Đặt biến build SVN_URL để trỏ staging, ví dụ:
//   SVN_URL=https://staging.example.com npx cap sync
const svnUrl = (process.env.SVN_URL || 'https://svn.superbai.io').replace(/\/+$/, '');
const host = new URL(svnUrl).host;

const config: CapacitorConfig = {
  appId: 'vn.saovietnhat.chamcong',
  appName: 'SVN Chấm công',
  webDir: 'www',
  server: {
    // Nạp thẳng trang web thật: cookie đăng nhập cùng nguồn, deploy web là app có giao diện mới.
    url: `${svnUrl}/?man=cham-cong`,
    // Chỉ tên miền SVN ở lại trong app; link ngoài mở bằng trình duyệt hệ thống.
    allowNavigation: [host],
    // Mất mạng hoặc máy chủ lỗi: hiện trang đóng gói sẵn trong app.
    errorPath: 'offline.html',
    cleartext: svnUrl.startsWith('http://'),
  },
  android: {
    // Chỉ bản debug mới cho soi WebView từ máy tính.
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'automatic',
  },
};

export default config;
