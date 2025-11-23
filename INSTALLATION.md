# Hướng dẫn Cài đặt K6

## 📋 Yêu cầu hệ thống

- **OS**: Windows 10/11, macOS, Linux
- **RAM**: Tối thiểu 4GB (khuyến nghị 8GB+)
- **CPU**: 2 cores (khuyến nghị 4+ cores)
- **Disk**: 500MB trống
- **Network**: Kết nối internet ổn định

## 🪟 Windows

### Cách 1: Sử dụng Chocolatey (Khuyến nghị)

```powershell
# Cài đặt Chocolatey (nếu chưa có)
Set-ExecutionPolicy Bypass -Scope Process -Force
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Cài đặt K6
choco install k6
```

### Cách 2: Windows Package Manager

```powershell
winget install k6 --source winget
```

### Cách 3: Download trực tiếp

1. Tải file từ: https://github.com/grafana/k6/releases
2. Chọn file `k6-v*-windows-amd64.zip`
3. Giải nén vào thư mục (ví dụ: `C:\k6`)
4. Thêm vào PATH:
   - Mở System Properties → Advanced → Environment Variables
   - Thêm `C:\k6` vào biến PATH
   - Khởi động lại PowerShell

### Cách 4: Sử dụng MSI Installer

```powershell
# Download MSI installer
Invoke-WebRequest -Uri "https://github.com/grafana/k6/releases/download/v0.48.0/k6-v0.48.0-windows-amd64.msi" -OutFile "k6-installer.msi"

# Chạy installer
Start-Process msiexec.exe -Wait -ArgumentList '/i k6-installer.msi /quiet'
```

## 🍎 macOS

### Cách 1: Homebrew (Khuyến nghị)

```bash
# Cài đặt Homebrew (nếu chưa có)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Cài đặt K6
brew install k6
```

### Cách 2: Download trực tiếp

```bash
# Download và cài đặt
curl -L https://github.com/grafana/k6/releases/download/v0.48.0/k6-v0.48.0-macos-amd64.tar.gz | tar xvz

# Di chuyển vào PATH
sudo mv k6 /usr/local/bin/

# Verify
k6 version
```

## 🐧 Linux

### Ubuntu/Debian

```bash
# Thêm GPG key
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69

# Thêm repository
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list

# Update và cài đặt
sudo apt-get update
sudo apt-get install k6
```

### Fedora/CentOS/RHEL

```bash
# Thêm repository
sudo dnf install https://dl.k6.io/rpm/repo.rpm

# Cài đặt K6
sudo dnf install k6
```

### Arch Linux

```bash
yay -S k6
```

### Generic Linux (Binary)

```bash
# Download
wget https://github.com/grafana/k6/releases/download/v0.48.0/k6-v0.48.0-linux-amd64.tar.gz

# Giải nén
tar -xzf k6-v0.48.0-linux-amd64.tar.gz

# Di chuyển vào PATH
sudo mv k6-v0.48.0-linux-amd64/k6 /usr/local/bin/

# Verify
k6 version
```

## 🐳 Docker

```bash
# Pull image
docker pull grafana/k6:latest

# Chạy test
docker run --rm -v $(pwd):/tests grafana/k6:latest run /tests/script.js

# Hoặc sử dụng Docker Compose (xem docker-compose.yml)
docker-compose up -d
```

## ✅ Kiểm tra cài đặt

```bash
# Check version
k6 version

# Chạy test đơn giản
k6 run --vus 1 --duration 10s https://test.k6.io

# Expected output:
#   ✓ status is 200
#   checks.........................: 100.00% ✓ X ✗ 0
#   http_req_duration..............: avg=XXms min=XXms med=XXms max=XXms p(95)=XXms
```

## 🔧 Cài đặt bổ sung

### 1. Extensions (Optional)

```bash
# K6 với browser testing (k6-browser)
# Đã tích hợp sẵn trong K6 v0.43.0+

# Verify browser support
k6 version --verbose
```

### 2. IDE Extensions

#### Visual Studio Code
- Extension: **k6** by Grafana Labs
- Features: Syntax highlighting, snippets, IntelliSense

```bash
# Cài đặt từ VS Code
code --install-extension grafana.k6
```

#### IntelliJ IDEA / WebStorm
- Plugin: **K6**
- Cài đặt từ: Settings → Plugins → Marketplace

### 3. k6-reporter (HTML Reports)

```bash
# Cài đặt với npm
npm install -g k6-to-html

# Sử dụng
k6 run --out json=results.json script.js
k6-to-html results.json --output results.html
```

## 🚀 Quick Start

```bash
# 1. Clone project này
git clone <your-repo>
cd k6-project

# 2. Chạy smoke test
k6 run tests/scenarios/load-test.js --vus 1 --duration 30s

# 3. Khởi động monitoring stack
docker-compose up -d

# 4. Chạy load test với output tới InfluxDB
k6 run --out influxdb=http://localhost:8086/k6 tests/scenarios/load-test.js

# 5. Xem dashboard
# Mở browser: http://localhost:3000
# Login: admin/admin
```

## 🔍 Troubleshooting

### Windows: "k6 is not recognized"

```powershell
# Kiểm tra PATH
$env:Path

# Thêm vào PATH tạm thời
$env:Path += ";C:\path\to\k6"

# Hoặc thêm vĩnh viễn qua System Properties
```

### macOS: "k6 cannot be opened because the developer cannot be verified"

```bash
# Allow K6 to run
sudo xattr -d com.apple.quarantine /usr/local/bin/k6
```

### Linux: Permission denied

```bash
# Add execute permission
chmod +x /usr/local/bin/k6

# Hoặc chạy với sudo
sudo k6 run script.js
```

### Docker: Cannot connect to InfluxDB

```bash
# Check services
docker-compose ps

# Check logs
docker-compose logs influxdb

# Restart services
docker-compose restart
```

## 📚 Next Steps

Sau khi cài đặt thành công:

1. Đọc [README.md](README.md) để hiểu cấu trúc project
2. Chạy test đầu tiên: `k6 run tests/scenarios/load-test.js`
3. Khám phá các test scenarios trong `tests/scenarios/`
4. Tìm hiểu về [Checks và Thresholds](README.md#44-cấu-hình-checks-và-thresholds)
5. Setup [Monitoring Dashboard](README.md#48-monitoring-và-alerting)

## 🆘 Support

- [K6 Documentation](https://k6.io/docs/)
- [K6 Community Forum](https://community.k6.io/)
- [K6 GitHub Issues](https://github.com/grafana/k6/issues)
- [K6 Slack Channel](https://k6.io/slack)

## 📝 License

K6 is open-source software licensed under the AGPL-3.0 License.

