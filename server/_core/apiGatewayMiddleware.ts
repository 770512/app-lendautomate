import { Request, Response, NextFunction } from "express";
import { logApiUsage, checkQuotaExceeded, checkQuotaWarning } from "../rateLimiting";
import { getTenantQuota, getTodayUsage } from "../rateLimiting";
import { createAlert } from "../alerts";

/**
 * API Gateway Middleware for request logging and rate limiting
 * Captures all API requests and enforces quota limits
 */

interface RateLimitContext {
  tenantId: number;
  userId: number;
  requestStartTime: number;
  endpoint: string;
  method: string;
}

// Store rate limit context on request object
declare global {
  namespace Express {
    interface Request {
      rateLimitContext?: RateLimitContext;
    }
  }
}

/**
 * Middleware to extract tenant and user context from request
 */
export function extractContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    // Extract tenant and user from session/JWT
    const tenantId = (req as any).user?.tenantId || 1;
    const userId = (req as any).user?.id || 1;

    // Store context on request
    (req as any).rateLimitContext = {
      tenantId,
      userId,
      requestStartTime: Date.now(),
      endpoint: req.path,
      method: req.method,
    };

    next();
  } catch (error) {
    console.error("[APIGateway] Error extracting context: ", error);
    next();
  }
}

/**
 * Middleware to check rate limits before processing request
 */
export async function rateLimitCheckMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const context = (req as any).rateLimitContext;

    if (!context) {
      next();
      return;
    }

    const { tenantId, userId } = context;

    // Skip rate limiting for certain endpoints
    const skipPaths = ["/health", "/metrics", "/api/oauth/callback"];
    if (skipPaths.some((path) => req.path.startsWith(path))) {
      next();
      return;
    }

    // Check if quota is exceeded
    const quotaExceeded = await checkQuotaExceeded(tenantId, userId);

    if (quotaExceeded.exceeded) {
      // Return 429 Too Many Requests
      const retryAfter = 3600; // 1 hour in seconds

      res.status(429).set({
        "Retry-After": retryAfter.toString(),
        "X-RateLimit-Limit": quotaExceeded.limit?.toString() || "unknown",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": (Date.now() + retryAfter * 1000).toString(),
      });

      res.json({
        error: "Rate limit exceeded",
        message: `Daily API quota of ${quotaExceeded.limit} requests has been exceeded`,
        retryAfter,
        quotaType: quotaExceeded.quotaType,
      });

      return;
    }

    // Check if approaching quota limit (warning)
    const quotaWarning = await checkQuotaWarning(tenantId, userId, 80);

    if (quotaWarning.warning) {
      // Add warning header
      res.set(
        "X-RateLimit-Warning",
        `You have used ${quotaWarning.percentageUsed}% of your daily quota`
      );
    }

    // Add rate limit headers to response
    const quota = await getTenantQuota(tenantId);
    const todayUsage = await getTodayUsage(tenantId);

    res.set({
      "X-RateLimit-Limit": quota.requestsPerDay?.toString() || "unknown",
      "X-RateLimit-Remaining": Math.max(
        0,
        (quota.requestsPerDay || 0) - (todayUsage.requestsUsed || 0)
      ).toString(),
      "X-RateLimit-Reset": new Date(
        new Date().setDate(new Date().getDate() + 1)
      ).getTime().toString(),
    });

    next();
  } catch (error) {
    console.error("[APIGateway] Error in rate limit check: ", error);
    // Don't block request on error, just log it
    next();
  }
}

/**
 * Middleware to log API usage after response is sent
 */
export async function logApiUsageMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Capture the original send function
  const originalSend = res.send;

  res.send = function (data: any) {
    // Log the API usage
    logApiUsageAsync(req, res);

    // Call the original send function
    return originalSend.call(this, data);
  };

  next();
}

/**
 * Async function to log API usage
 */
async function logApiUsageAsync(req: Request, res: Response): Promise<void> {
  try {
    const context = (req as any).rateLimitContext;

    if (!context) {
      return;
    }

    const { tenantId, userId, requestStartTime, endpoint, method } = context;

    // Calculate response time
    const responseTime = Date.now() - requestStartTime;

    // Get request and response sizes
    const requestSize = JSON.stringify(req.body || {}).length;
    const responseSize = res.get("Content-Length")
      ? parseInt(res.get("Content-Length") || "0")
      : 0;

    // Get IP address
    const ipAddress =
      (req.headers["x-forwarded-for"] as string) ||
      (req.socket.remoteAddress as string) ||
      "unknown";

    // Get user agent
    const userAgent = req.get("User-Agent") || "unknown";

    // Log to database
    await logApiUsage(
      tenantId,
      userId,
      endpoint,
      method,
      res.statusCode,
      responseTime,
      requestSize,
      responseSize,
      ipAddress,
      userAgent
    );

    // Log to console for debugging
    console.log(
      `[APIGateway] ${method} ${endpoint} - ${res.statusCode} - ${responseTime}ms`
    );
  } catch (error) {
    console.error("[APIGateway] Error logging API usage: ", error);
  }
}

/**
 * Middleware to handle rate limit errors gracefully
 */
export function rateLimitErrorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err.status === 429) {
    const retryAfter = err.retryAfter || 3600;

    res.status(429).set({
      "Retry-After": retryAfter.toString(),
      "Content-Type": "application/json",
    });

    res.json({
      error: "Rate limit exceeded",
      message: err.message || "Too many requests",
      retryAfter,
    });

    return;
  }

  next(err);
}

/**
 * Middleware to add rate limit info to response locals
 */
export async function attachRateLimitInfoMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const context = (req as any).rateLimitContext;

    if (!context) {
      next();
      return;
    }

    const { tenantId } = context;

    // Get quota and usage info
    const quota = await getTenantQuota(tenantId);
    const todayUsage = await getTodayUsage(tenantId);

    // Attach to response locals for use in error handlers
    res.locals.rateLimitInfo = {
      quota,
      todayUsage,
      remaining: Math.max(0, (quota.requestsPerDay || 0) - (todayUsage.requestsUsed || 0)),
      percentageUsed: Math.round(
        ((todayUsage.requestsUsed || 0) / (quota.requestsPerDay || 1)) * 100
      ),
    };

    next();
  } catch (error) {
    console.error("[APIGateway] Error attaching rate limit info: ", error);
    next();
  }
}

/**
 * Initialize all API gateway middleware
 */
export function initializeApiGatewayMiddleware(app: any): void {
  console.log("[APIGateway] Initializing API gateway middleware");

  // Order matters: extract context first, then check rate limits, then log usage
  app.use(extractContextMiddleware);
  app.use(rateLimitCheckMiddleware);
  app.use(attachRateLimitInfoMiddleware);
  app.use(logApiUsageMiddleware);

  // Error handler for rate limit errors
  app.use(rateLimitErrorHandler);

  console.log("[APIGateway] API gateway middleware initialized");
}

/**
 * Utility function to get rate limit info from response
 */
export function getRateLimitInfo(res: Response): any {
  return res.locals.rateLimitInfo;
}
