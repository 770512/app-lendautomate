# LendAutomate v1.0 - Deployment & Operations Guide

**Document Version:** 1.0  
**Release Date:** March 2, 2026  
**Status:** Final  
**Prepared By:** DevOps & Engineering Team

---

## Table of Contents

1. Deployment Overview
2. Pre-Deployment Checklist
3. Deployment Process
4. Post-Deployment Verification
5. Database Migrations
6. Monitoring & Alerts
7. Backup & Recovery
8. Scaling & Performance
9. Troubleshooting
10. Rollback Procedures

---

## 1. Deployment Overview

### 1.1 Deployment Architecture

LendAutomate v1.0 is deployed on the Manus Platform with the following components:

- **Frontend:** React 19 application served via CDN
- **Backend:** Express.js + Node.js application
- **Database:** MySQL/TiDB with automated backups
- **Storage:** AWS S3 for file storage
- **Email:** Resend/SendGrid for transactional emails
- **Monitoring:** Built-in logging and error tracking

### 1.2 Deployment Environments

| Environment | Purpose | Database | Backups |
|-------------|---------|----------|---------|
| Development | Local development | Local MySQL | Manual |
| Staging | Pre-production testing | Staging MySQL | Daily |
| Production | Live application | Production MySQL | Hourly |

### 1.3 Release Process

```
Feature Development
  ↓
Code Review & Testing
  ↓
Merge to Main Branch
  ↓
Automated Build & Tests
  ↓
Deploy to Staging
  ↓
Staging Verification
  ↓
Deploy to Production
  ↓
Production Monitoring
```

---

## 2. Pre-Deployment Checklist

### 2.1 Code Readiness

- [ ] All tests passing (1564+ tests)
- [ ] Code review completed
- [ ] No TypeScript errors
- [ ] No security vulnerabilities
- [ ] Performance benchmarks met
- [ ] Documentation updated
- [ ] Changelog updated

### 2.2 Database Readiness

- [ ] All migrations generated
- [ ] Migration SQL reviewed
- [ ] Rollback plan documented
- [ ] Backup scheduled
- [ ] Database indexes verified
- [ ] Query performance tested

### 2.3 Configuration Readiness

- [ ] Environment variables configured
- [ ] API keys and secrets set
- [ ] Database connection strings verified
- [ ] Email service credentials configured
- [ ] S3 bucket configured
- [ ] CORS settings verified
- [ ] SSL certificates valid

### 2.4 Operational Readiness

- [ ] Monitoring configured
- [ ] Alert thresholds set
- [ ] Runbook prepared
- [ ] On-call schedule established
- [ ] Communication plan ready
- [ ] Rollback plan documented

---

## 3. Deployment Process

### 3.1 Deploying to Staging

1. **Prepare Release**
   ```bash
   git checkout main
   git pull origin main
   npm install
   npm run build
   ```

2. **Run Tests**
   ```bash
   npm run test
   ```

3. **Deploy to Staging**
   ```bash
   npm run deploy:staging
   ```

4. **Verify Deployment**
   - Check application is running
   - Verify database connection
   - Test critical user flows
   - Check logs for errors

### 3.2 Deploying to Production

1. **Final Verification**
   - Confirm staging tests passed
   - Review changelog
   - Verify rollback plan
   - Notify stakeholders

2. **Deploy to Production**
   ```bash
   npm run deploy:production
   ```

3. **Post-Deployment**
   - Monitor error rates
   - Check performance metrics
   - Verify email delivery
   - Monitor database load

### 3.3 Database Migration Deployment

1. **Generate Migration**
   ```bash
   cd drizzle
   pnpm drizzle-kit generate
   ```

2. **Review Migration SQL**
   ```bash
   cat drizzle/[timestamp]_migration.sql
   ```

3. **Test Migration**
   - Run migration on staging database
   - Verify data integrity
   - Test application functionality
   - Measure migration time

4. **Deploy Migration**
   ```bash
   npm run migrate:production
   ```

5. **Verify Migration**
   - Check all tables created/modified
   - Verify indexes created
   - Check data integrity
   - Monitor query performance

---

## 4. Post-Deployment Verification

### 4.1 Application Health Checks

1. **Frontend Verification**
   - [ ] Application loads without errors
   - [ ] All pages accessible
   - [ ] Navigation works correctly
   - [ ] Forms submit successfully
   - [ ] Charts and visualizations render

2. **Backend Verification**
   - [ ] API endpoints responding
   - [ ] Database queries executing
   - [ ] Authentication working
   - [ ] Permissions enforced
   - [ ] Error handling working

3. **Integration Verification**
   - [ ] Email sending working
   - [ ] File uploads to S3 working
   - [ ] Webhooks receiving events
   - [ ] Notifications being sent
   - [ ] Cron jobs executing

### 4.2 Performance Verification

1. **Page Load Times**
   - Target: < 2 seconds (95th percentile)
   - Measure with real user monitoring
   - Compare to baseline

2. **API Response Times**
   - Target: < 500ms (95th percentile)
   - Monitor critical endpoints
   - Check database query times

3. **Database Performance**
   - Monitor query execution times
   - Check slow query log
   - Verify indexes are being used
   - Monitor connection pool

### 4.3 Error Monitoring

1. **Error Rate**
   - Target: < 0.1% error rate
   - Monitor 500 errors
   - Monitor 4xx errors
   - Check error logs

2. **Critical Errors**
   - Database connection errors
   - Authentication failures
   - Payment processing errors
   - Email delivery failures

### 4.4 User Acceptance Testing

1. **Smoke Tests**
   - [ ] User can log in
   - [ ] User can create lead
   - [ ] User can create deal
   - [ ] User can view portfolio
   - [ ] User can receive notifications

2. **Functional Tests**
   - [ ] Lead management workflow
   - [ ] Deal origination workflow
   - [ ] Underwriting workflow
   - [ ] Fund management workflow
   - [ ] Investor portal workflow

---

## 5. Database Migrations

### 5.1 Migration Process

1. **Create Schema Changes**
   - Edit `drizzle/schema.ts`
   - Add/modify/delete tables
   - Add/modify/delete columns
   - Add/modify/delete indexes

2. **Generate Migration**
   ```bash
   cd drizzle
   pnpm drizzle-kit generate
   ```

3. **Review Generated SQL**
   - Check table creation statements
   - Verify column types and constraints
   - Check index definitions
   - Review foreign key relationships

4. **Test Migration**
   ```bash
   # On staging database
   mysql -u user -p database < migration.sql
   ```

5. **Deploy Migration**
   ```bash
   npm run migrate:production
   ```

### 5.2 Rollback Procedure

If a migration causes issues:

1. **Identify Issue**
   - Check error logs
   - Verify data integrity
   - Measure performance impact

2. **Rollback Migration**
   ```bash
   # Restore from backup
   mysql -u user -p database < backup.sql
   ```

3. **Fix Schema**
   - Revert schema changes
   - Generate corrected migration
   - Test thoroughly

4. **Redeploy**
   - Deploy corrected migration
   - Verify functionality
   - Monitor performance

### 5.3 Zero-Downtime Migrations

For large tables, use these strategies:

1. **Add Column with Default**
   ```sql
   ALTER TABLE deals ADD COLUMN new_column VARCHAR(255) DEFAULT '';
   ```

2. **Backfill Data**
   ```sql
   UPDATE deals SET new_column = 'value' WHERE new_column = '';
   ```

3. **Add Constraint**
   ```sql
   ALTER TABLE deals MODIFY COLUMN new_column VARCHAR(255) NOT NULL;
   ```

4. **Remove Old Column** (if replacing)
   ```sql
   ALTER TABLE deals DROP COLUMN old_column;
   ```

---

## 6. Monitoring & Alerts

### 6.1 Key Metrics to Monitor

| Metric | Target | Alert Threshold |
|--------|--------|-----------------|
| Error Rate | < 0.1% | > 1% |
| Page Load Time | < 2s | > 5s |
| API Response Time | < 500ms | > 2s |
| Database Query Time | < 100ms | > 500ms |
| CPU Usage | < 70% | > 90% |
| Memory Usage | < 70% | > 90% |
| Disk Usage | < 70% | > 90% |
| Database Connections | < 80% | > 95% |

### 6.2 Log Locations

```
Development:
- Dev Server: .manus-logs/devserver.log
- Browser Console: .manus-logs/browserConsole.log
- Network: .manus-logs/networkRequests.log
- Session: .manus-logs/sessionReplay.log

Production:
- Application Logs: /var/log/lendautomate/app.log
- Error Logs: /var/log/lendautomate/error.log
- Access Logs: /var/log/lendautomate/access.log
```

### 6.3 Alert Configuration

Configure alerts for:

1. **Error Rate**
   - Alert if error rate > 1%
   - Alert if 500 errors > 10 per minute

2. **Performance**
   - Alert if page load time > 5 seconds
   - Alert if API response time > 2 seconds

3. **Database**
   - Alert if query time > 500ms
   - Alert if connection pool > 95%
   - Alert if disk usage > 90%

4. **External Services**
   - Alert if email delivery fails
   - Alert if S3 upload fails
   - Alert if webhook delivery fails

---

## 7. Backup & Recovery

### 7.1 Backup Strategy

**Automated Backups:**
- Hourly: Last 24 hours
- Daily: Last 7 days
- Weekly: Last 4 weeks
- Monthly: Last 12 months

**Backup Location:** AWS S3 with encryption

**Backup Verification:** Weekly restore test

### 7.2 Manual Backup

```bash
# Create backup
mysqldump -u user -p database > backup_$(date +%Y%m%d_%H%M%S).sql

# Compress backup
gzip backup_*.sql

# Upload to S3
aws s3 cp backup_*.sql.gz s3://backups/
```

### 7.3 Restore from Backup

```bash
# Download backup
aws s3 cp s3://backups/backup_*.sql.gz .

# Decompress
gunzip backup_*.sql.gz

# Restore
mysql -u user -p database < backup_*.sql

# Verify
SELECT COUNT(*) FROM users;
```

### 7.4 Recovery Time Objectives (RTO/RPO)

| Scenario | RTO | RPO |
|----------|-----|-----|
| Single Table Corruption | 15 minutes | 1 hour |
| Database Failure | 30 minutes | 1 hour |
| Server Failure | 1 hour | 1 hour |
| Data Center Failure | 4 hours | 1 hour |

---

## 8. Scaling & Performance

### 8.1 Horizontal Scaling

**Frontend Scaling:**
- Static assets served via CDN
- No state stored on frontend servers
- Can scale horizontally without issues

**Backend Scaling:**
- Stateless application servers
- Database connection pooling
- Load balancing across servers
- Session storage in database

**Database Scaling:**
- Read replicas for read-heavy workloads
- Connection pooling (max 100 connections)
- Query optimization and indexing
- Sharding for very large datasets (future)

### 8.2 Performance Optimization

1. **Database Optimization**
   - Add indexes on frequently queried columns
   - Optimize slow queries
   - Use connection pooling
   - Archive old data

2. **Application Optimization**
   - Implement caching layer
   - Optimize API responses
   - Compress responses (GZIP)
   - Lazy load components

3. **Frontend Optimization**
   - Code splitting by route
   - Minify CSS/JS
   - Compress images
   - Cache static assets

### 8.3 Load Testing

Perform load testing before major releases:

```bash
# Using Apache Bench
ab -n 10000 -c 100 https://app.lendautomate.com/

# Using wrk
wrk -t12 -c400 -d30s https://app.lendautomate.com/
```

---

## 9. Troubleshooting

### 9.1 Application Won't Start

**Symptoms:** Application crashes on startup

**Diagnosis:**
```bash
# Check logs
tail -f .manus-logs/devserver.log

# Check database connection
mysql -u user -p -h host database

# Check environment variables
echo $DATABASE_URL
```

**Solutions:**
1. Verify database is running
2. Check database credentials
3. Check environment variables
4. Run migrations: `npm run migrate`

### 9.2 High Error Rate

**Symptoms:** > 1% of requests returning errors

**Diagnosis:**
```bash
# Check error logs
tail -100 /var/log/lendautomate/error.log

# Check database performance
SHOW PROCESSLIST;
SHOW SLOW LOGS;

# Check disk space
df -h
```

**Solutions:**
1. Scale up database resources
2. Optimize slow queries
3. Clear cache
4. Restart application

### 9.3 Slow Performance

**Symptoms:** Page load time > 5 seconds

**Diagnosis:**
```bash
# Check database query time
EXPLAIN SELECT * FROM deals WHERE status = 'submitted';

# Check application logs
grep "Query took" .manus-logs/app.log

# Check resource usage
top
```

**Solutions:**
1. Add database indexes
2. Optimize queries
3. Scale up resources
4. Implement caching

### 9.4 Database Connection Issues

**Symptoms:** "Too many connections" error

**Diagnosis:**
```bash
# Check connection count
SHOW STATUS LIKE 'Threads_connected';

# Check max connections
SHOW VARIABLES LIKE 'max_connections';

# Check active connections
SHOW PROCESSLIST;
```

**Solutions:**
1. Increase max_connections
2. Implement connection pooling
3. Close idle connections
4. Scale database

---

## 10. Rollback Procedures

### 10.1 Application Rollback

If deployment causes critical issues:

1. **Identify Issue**
   - Check error rate
   - Check user reports
   - Review logs

2. **Initiate Rollback**
   ```bash
   npm run rollback:production
   ```

3. **Verify Rollback**
   - Check application is running
   - Verify error rate is normal
   - Test critical workflows

4. **Post-Mortem**
   - Identify root cause
   - Document issue
   - Plan fix
   - Redeploy when ready

### 10.2 Database Rollback

If migration causes issues:

1. **Identify Issue**
   - Check database errors
   - Verify data integrity
   - Check application errors

2. **Restore from Backup**
   ```bash
   mysql -u user -p database < backup_pre_migration.sql
   ```

3. **Verify Restoration**
   - Check all tables present
   - Verify data integrity
   - Test application

4. **Fix Migration**
   - Review migration SQL
   - Fix issues
   - Test on staging
   - Redeploy

### 10.3 Communication During Rollback

1. **Notify Stakeholders**
   - Send status update
   - Explain issue
   - Provide ETA for resolution

2. **Update Status Page**
   - Mark service as degraded
   - Provide updates every 15 minutes
   - Communicate resolution

3. **Post-Incident**
   - Send incident report
   - Document timeline
   - Identify improvements

---

## 11. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Mar 2, 2026 | DevOps Team | Initial release |

---

**End of Deployment & Operations Guide**
