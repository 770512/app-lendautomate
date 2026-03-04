# Mortgage Automator - Deployment & Operations Guide

**Version:** 1.0.0  
**Last Updated:** March 4, 2026

---

## 📋 Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Environment Setup](#environment-setup)
3. [Database Migration](#database-migration)
4. [Deployment Steps](#deployment-steps)
5. [Post-Deployment Verification](#post-deployment-verification)
6. [Monitoring & Alerts](#monitoring--alerts)
7. [Backup & Recovery](#backup--recovery)
8. [Troubleshooting](#troubleshooting)

---

## ✅ Pre-Deployment Checklist

Before deploying to production, ensure:

- [ ] All tests passing (737+ tests)
- [ ] TypeScript compilation successful
- [ ] Code review completed
- [ ] Database migrations tested in staging
- [ ] Environment variables configured
- [ ] SSL certificates valid
- [ ] Backup strategy in place
- [ ] Monitoring configured
- [ ] Incident response plan ready
- [ ] Security audit completed

---

## 🔧 Environment Setup

### Required Environment Variables

```bash
# Database
DATABASE_URL=mysql://user:password@host:3306/mortgage_automator

# Authentication
JWT_SECRET=your-jwt-secret-key-min-32-chars
VITE_APP_ID=your-manus-app-id
OAUTH_SERVER_URL=https://api.manus.im
VITE_OAUTH_PORTAL_URL=https://portal.manus.im

# Owner Information
OWNER_NAME=Your Organization Name
OWNER_OPEN_ID=your-open-id

# Manus APIs
BUILT_IN_FORGE_API_URL=https://api.manus.im/forge
BUILT_IN_FORGE_API_KEY=your-api-key
VITE_FRONTEND_FORGE_API_KEY=your-frontend-key
VITE_FRONTEND_FORGE_API_URL=https://api.manus.im/forge

# Email Service
RESEND_API_KEY=your-resend-api-key

# Push Notifications
VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key

# Analytics
VITE_ANALYTICS_ENDPOINT=https://analytics.manus.im
VITE_ANALYTICS_WEBSITE_ID=your-website-id

# Application
NODE_ENV=production
PORT=3000
```

### Recommended Production Settings

```bash
# Node.js
NODE_OPTIONS="--max-old-space-size=4096"

# Database Connection Pool
DB_POOL_MIN=10
DB_POOL_MAX=20

# API Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=1000

# Session
SESSION_TIMEOUT_MINUTES=60
REFRESH_TOKEN_EXPIRY_DAYS=7

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

---

## 🗄️ Database Migration

### Pre-Migration Backup

```bash
# Create full database backup
mysqldump -u user -p mortgage_automator > backup_$(date +%Y%m%d_%H%M%S).sql

# Verify backup
ls -lh backup_*.sql
```

### Running Migrations

```bash
# 1. Review pending migrations
pnpm drizzle-kit status

# 2. Generate migration (if schema changed)
pnpm drizzle-kit generate

# 3. Apply migrations
pnpm drizzle-kit migrate

# 4. Verify migration success
pnpm drizzle-kit status
```

### Schema Validation

```bash
# Verify schema matches expectations
mysql -u user -p mortgage_automator -e "SHOW TABLES;" | wc -l
# Expected: 130+ tables

# Check key tables exist
mysql -u user -p mortgage_automator -e "
  SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES 
  WHERE TABLE_SCHEMA='mortgage_automator' 
  ORDER BY TABLE_NAME;
"
```

---

## 🚀 Deployment Steps

### Step 1: Build Application

```bash
# Install dependencies
pnpm install

# Run type checking
pnpm type-check

# Run tests
pnpm test

# Build frontend
pnpm build

# Verify build output
ls -la dist/
```

### Step 2: Create Checkpoint

In Manus Management UI:
1. Navigate to Dashboard
2. Click "Save Checkpoint"
3. Enter description: "v1.0.0 Production Release"
4. Verify checkpoint created successfully

### Step 3: Deploy via Manus

In Manus Management UI:
1. Navigate to Publish section
2. Review checkpoint details
3. Click "Publish" button
4. Wait for deployment to complete (typically 2-5 minutes)

### Step 4: Verify Deployment

```bash
# Check deployment status
curl https://your-domain.manus.space/api/health

# Expected response:
# {
#   "status": "ok",
#   "version": "1.0.0",
#   "timestamp": "2026-03-04T12:00:00Z"
# }
```

---

## ✔️ Post-Deployment Verification

### Health Checks

```bash
# API health
curl -H "Authorization: Bearer {token}" \
  https://your-domain.manus.space/api/trpc/auth.me

# Database connectivity
curl -H "Authorization: Bearer {token}" \
  https://your-domain.manus.space/api/trpc/system.health

# Expected response: { "status": "ok", "database": "connected" }
```

### Smoke Tests

```bash
# 1. Test authentication
curl -X POST https://your-domain.manus.space/api/trpc/auth.login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'

# 2. Test lead creation
curl -X POST https://your-domain.manus.space/api/trpc/leads.create \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName":"Test",
    "lastName":"Lead",
    "loanAmount":500000,
    "propertyValue":650000,
    "loanType":"Bridge"
  }'

# 3. Test deal creation
curl -X POST https://your-domain.manus.space/api/trpc/deals.create \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "leadId":1,
    "productType":"Bridge",
    "loanAmount":500000,
    "interestRate":8.5,
    "loanTerm":24
  }'
```

### Performance Baseline

```bash
# Measure API response time
time curl -H "Authorization: Bearer {token}" \
  https://your-domain.manus.space/api/trpc/leads.list

# Expected: < 200ms response time

# Check database query performance
# Monitor in application logs for slow queries (> 1s)
```

---

## 📊 Monitoring & Alerts

### Key Metrics to Monitor

| Metric | Alert Threshold | Check Frequency |
|--------|-----------------|-----------------|
| API Response Time (p95) | > 500ms | Every 5 min |
| Error Rate | > 1% | Every 5 min |
| Database Connection Pool | > 80% | Every 1 min |
| Memory Usage | > 80% | Every 1 min |
| Disk Usage | > 85% | Every 10 min |
| SSL Certificate Expiry | < 30 days | Daily |

### Setting Up Monitoring

1. **Application Logs**
   ```bash
   # View logs in real-time
   tail -f /var/log/mortgage-automator/app.log
   
   # Search for errors
   grep "ERROR" /var/log/mortgage-automator/app.log
   ```

2. **Database Monitoring**
   ```bash
   # Check slow queries
   mysql -u user -p mortgage_automator -e "
     SELECT * FROM mysql.slow_log 
     WHERE query_time > 1 
     ORDER BY query_time DESC LIMIT 10;
   "
   ```

3. **System Monitoring**
   ```bash
   # CPU and Memory
   top -b -n 1 | head -20
   
   # Disk Usage
   df -h
   
   # Network
   netstat -an | grep ESTABLISHED | wc -l
   ```

### Alert Configuration

Configure alerts for:
- API response time > 500ms
- Error rate > 1%
- Database connection failures
- Memory usage > 80%
- Disk usage > 85%
- SSL certificate expiry < 30 days

---

## 💾 Backup & Recovery

### Automated Backups

```bash
# Daily backup script (add to crontab)
0 2 * * * /usr/local/bin/backup-mortgage-automator.sh

# Backup script content
#!/bin/bash
BACKUP_DIR="/backups/mortgage-automator"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Create backup
mysqldump -u user -p mortgage_automator \
  | gzip > $BACKUP_DIR/backup_$TIMESTAMP.sql.gz

# Keep last 30 days of backups
find $BACKUP_DIR -name "backup_*.sql.gz" -mtime +30 -delete

# Upload to S3
aws s3 cp $BACKUP_DIR/backup_$TIMESTAMP.sql.gz \
  s3://backups/mortgage-automator/
```

### Recovery Procedure

```bash
# 1. Stop application
systemctl stop mortgage-automator

# 2. Restore from backup
gunzip < backup_20260304_020000.sql.gz | mysql -u user -p mortgage_automator

# 3. Verify restoration
mysql -u user -p mortgage_automator -e "SELECT COUNT(*) FROM deals;"

# 4. Start application
systemctl start mortgage-automator

# 5. Verify functionality
curl https://your-domain.manus.space/api/health
```

### Point-in-Time Recovery

```bash
# Enable binary logging in MySQL
[mysqld]
log_bin = /var/log/mysql/mysql-bin.log
binlog_format = ROW

# Recover to specific point in time
mysqlbinlog /var/log/mysql/mysql-bin.* \
  --start-datetime="2026-03-04 10:00:00" \
  --stop-datetime="2026-03-04 11:00:00" | mysql -u user -p mortgage_automator
```

---

## 🔧 Troubleshooting

### Common Issues

#### Issue: API returning 500 errors

```bash
# 1. Check application logs
tail -f /var/log/mortgage-automator/app.log

# 2. Verify database connection
mysql -u user -p -e "SELECT 1;"

# 3. Check environment variables
env | grep DATABASE_URL

# 4. Restart application
systemctl restart mortgage-automator
```

#### Issue: Slow database queries

```bash
# 1. Enable slow query log
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 1;

# 2. Analyze slow queries
mysql -u user -p mortgage_automator -e "
  SELECT * FROM mysql.slow_log 
  ORDER BY query_time DESC LIMIT 10;
"

# 3. Add missing indexes
ANALYZE TABLE deals;
ANALYZE TABLE loans;
ANALYZE TABLE payments;

# 4. Optimize tables
OPTIMIZE TABLE deals;
OPTIMIZE TABLE loans;
```

#### Issue: High memory usage

```bash
# 1. Check Node.js memory
ps aux | grep node

# 2. Increase memory limit
NODE_OPTIONS="--max-old-space-size=8192"

# 3. Check for memory leaks
node --inspect=9229 server/_core/index.ts

# 4. Restart application
systemctl restart mortgage-automator
```

#### Issue: SSL certificate errors

```bash
# 1. Check certificate expiry
openssl x509 -in /etc/ssl/certs/your-cert.crt -noout -dates

# 2. Renew certificate (if using Let's Encrypt)
certbot renew

# 3. Verify certificate chain
openssl s_client -connect your-domain.manus.space:443

# 4. Restart web server
systemctl restart nginx
```

---

## 📋 Maintenance Tasks

### Weekly Tasks

- [ ] Review error logs
- [ ] Check database backup completion
- [ ] Verify SSL certificate validity
- [ ] Monitor disk usage
- [ ] Review performance metrics

### Monthly Tasks

- [ ] Database maintenance (OPTIMIZE, ANALYZE)
- [ ] Review and optimize slow queries
- [ ] Update dependencies
- [ ] Security audit
- [ ] Capacity planning review

### Quarterly Tasks

- [ ] Major version updates
- [ ] Disaster recovery drill
- [ ] Security penetration testing
- [ ] Performance optimization review
- [ ] Compliance audit

---

## 🔒 Security Considerations

### SSL/TLS Configuration

```nginx
# Nginx SSL configuration
server {
    listen 443 ssl http2;
    server_name your-domain.manus.space;

    ssl_certificate /etc/ssl/certs/your-cert.crt;
    ssl_certificate_key /etc/ssl/private/your-key.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
}
```

### Database Security

```sql
-- Create restricted user for application
CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'strong_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON mortgage_automator.* TO 'app_user'@'localhost';
FLUSH PRIVILEGES;

-- Disable root remote access
DELETE FROM mysql.user WHERE User='root' AND Host NOT IN ('localhost', '127.0.0.1', '::1');
FLUSH PRIVILEGES;
```

### API Security Headers

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'
```

---

## 📞 Support & Escalation

### Escalation Path

1. **Tier 1 - Application Issues**
   - Check logs
   - Verify configuration
   - Restart services

2. **Tier 2 - Database Issues**
   - Check database connectivity
   - Review slow queries
   - Optimize indexes

3. **Tier 3 - Infrastructure Issues**
   - Check system resources
   - Review network connectivity
   - Contact hosting provider

### Emergency Contacts

- **On-Call Engineer:** [Contact Info]
- **Database Administrator:** [Contact Info]
- **Infrastructure Team:** [Contact Info]
- **Security Team:** [Contact Info]

---

**Last Updated:** March 4, 2026  
**Version:** 1.0.0  
**Status:** Production Ready
