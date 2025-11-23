# K6 Monitoring Stack

## Tổng quan

Stack monitoring này bao gồm:
- **InfluxDB 2.7**: Time-series database để lưu trữ metrics từ K6
- **Grafana**: Visualization platform để hiển thị metrics
- **Prometheus** (Optional): Alternative monitoring solution

## Cài đặt và khởi động

### Yêu cầu
- Docker
- Docker Compose

### Khởi động monitoring stack

```bash
cd monitoring
docker-compose up -d
```

### Kiểm tra trạng thái

```bash
docker-compose ps
```

### Truy cập services

- **Grafana**: http://localhost:3000
  - Username: `admin`
  - Password: `admin`
  
- **InfluxDB**: http://localhost:8086
  - Username: `admin`
  - Password: `admin123456`
  - Organization: `k6org`
  - Bucket: `k6`
  - Token: `k6-token-secret`

- **Prometheus**: http://localhost:9090

## Chạy K6 test với InfluxDB output

### Sử dụng InfluxDB v2

```bash
# Set environment variables
export K6_INFLUXDB_ORGANIZATION=k6org
export K6_INFLUXDB_BUCKET=k6
export K6_INFLUXDB_TOKEN=k6-token-secret

# Run test with InfluxDB output
k6 run --out influxdb=http://localhost:8086 tests/basic/load-test.js
```

### Hoặc sử dụng inline config

```bash
k6 run \
  --out influxdb=http://localhost:8086 \
  -e K6_INFLUXDB_ORGANIZATION=k6org \
  -e K6_INFLUXDB_BUCKET=k6 \
  -e K6_INFLUXDB_TOKEN=k6-token-secret \
  tests/basic/load-test.js
```

## Cấu hình Grafana

### Import Dashboard

1. Đăng nhập vào Grafana: http://localhost:3000
2. Go to **Dashboards** → **Import**
3. Upload file `grafana-dashboard.json`
4. Select **InfluxDB** datasource
5. Click **Import**

### Tạo Datasource thủ công

1. Go to **Configuration** → **Data Sources**
2. Click **Add data source**
3. Select **InfluxDB**
4. Configure:
   - **Name**: InfluxDB-K6
   - **Query Language**: Flux
   - **URL**: http://influxdb:8086
   - **Organization**: k6org
   - **Token**: k6-token-secret
   - **Default Bucket**: k6
5. Click **Save & Test**

## Metrics trong InfluxDB

K6 tự động gửi các metrics sau vào InfluxDB:

### Built-in Metrics
- `http_req_duration`: HTTP request duration
- `http_req_failed`: HTTP request failure rate
- `http_reqs`: Total HTTP requests
- `http_req_waiting`: Time waiting for response
- `http_req_receiving`: Time receiving response
- `http_req_sending`: Time sending request
- `http_req_connecting`: Connection time
- `http_req_tls_handshaking`: TLS handshake time
- `vus`: Virtual users
- `vus_max`: Maximum virtual users
- `iterations`: Number of iterations
- `iteration_duration`: Iteration duration
- `data_received`: Data received
- `data_sent`: Data sent
- `checks`: Check success rate

### Custom Metrics
Nếu bạn định nghĩa custom metrics trong test scripts, chúng cũng sẽ được gửi vào InfluxDB.

## Truy vấn Metrics

### InfluxDB UI

1. Truy cập: http://localhost:8086
2. Login với credentials
3. Go to **Data Explorer**
4. Select bucket: `k6`
5. Build queries với Flux language

### Flux Query Examples

```flux
// Get average response time
from(bucket: "k6")
  |> range(start: -1h)
  |> filter(fn: (r) => r["_measurement"] == "http_req_duration")
  |> filter(fn: (r) => r["_field"] == "value")
  |> mean()

// Get error rate
from(bucket: "k6")
  |> range(start: -1h)
  |> filter(fn: (r) => r["_measurement"] == "http_req_failed")
  |> filter(fn: (r) => r["_field"] == "value")
  |> mean()

// Get request rate
from(bucket: "k6")
  |> range(start: -1h)
  |> filter(fn: (r) => r["_measurement"] == "http_reqs")
  |> filter(fn: (r) => r["_field"] == "value")
  |> derivative(unit: 1s, nonNegative: true)
```

## Alerts và Notifications

### Grafana Alerts

1. Trong Grafana dashboard, click vào panel muốn tạo alert
2. Edit panel → Alert tab
3. Configure alert conditions
4. Set notification channels

### Alert Channels

Grafana hỗ trợ nhiều notification channels:
- Email
- Slack
- PagerDuty
- Webhook
- Microsoft Teams
- Discord

## Maintenance

### Backup InfluxDB data

```bash
docker exec k6-influxdb influx backup /backup -t k6-token-secret
docker cp k6-influxdb:/backup ./influxdb-backup
```

### Restore InfluxDB data

```bash
docker cp ./influxdb-backup k6-influxdb:/backup
docker exec k6-influxdb influx restore /backup -t k6-token-secret
```

### Clear old data

```bash
# Delete data older than 30 days
docker exec k6-influxdb influx delete \
  --org k6org \
  --bucket k6 \
  --start 1970-01-01T00:00:00Z \
  --stop $(date -d '30 days ago' -Ins) \
  --token k6-token-secret
```

## Dừng monitoring stack

```bash
docker-compose down
```

## Xóa toàn bộ (bao gồm data)

```bash
docker-compose down -v
```

## Troubleshooting

### K6 không gửi được metrics

1. Kiểm tra InfluxDB có chạy không:
   ```bash
   docker logs k6-influxdb
   ```

2. Kiểm tra token và organization đúng chưa

3. Thử ping InfluxDB:
   ```bash
   curl http://localhost:8086/health
   ```

### Grafana không hiển thị data

1. Kiểm tra datasource đã configure đúng chưa
2. Kiểm tra time range trong dashboard
3. Xem logs Grafana:
   ```bash
   docker logs k6-grafana
   ```

### Performance issues

- InfluxDB có thể consume nhiều RAM, tăng memory limit nếu cần
- Retention policy: Xóa data cũ để giảm storage
- Indexing: Tối ưu tags trong K6 tests

## Best Practices

1. **Tagging**: Sử dụng tags trong K6 để phân loại metrics
   ```javascript
   http.get('http://example.com', {
     tags: { name: 'my_endpoint', type: 'api' }
   });
   ```

2. **Retention**: Cấu hình retention policy phù hợp
   - Short-term: 7-30 days (detailed metrics)
   - Long-term: 1-2 years (aggregated metrics)

3. **Downsampling**: Tạo continuous queries để aggregate data

4. **Dashboard organization**: Tạo dashboards riêng cho mỗi service/test type

5. **Alerting**: Set up alerts cho các metrics quan trọng:
   - P95 response time > threshold
   - Error rate > threshold
   - Throughput drop

## Resources

- [K6 Documentation](https://k6.io/docs/)
- [InfluxDB Documentation](https://docs.influxdata.com/)
- [Grafana Documentation](https://grafana.com/docs/)
- [K6 with InfluxDB Guide](https://k6.io/docs/results-output/real-time/influxdb/)

