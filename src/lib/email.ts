import { getEnvVar } from "./env";

export async function sendPasswordResetEmail({
  to,
  username,
  resetUrl,
}: {
  to: string;
  username: string;
  resetUrl: string;
}): Promise<{ delivered: boolean; provider: "resend" | "console" | "none" }> {
  const apiKey = await getEnvVar("RESEND_API_KEY");
  const from = (await getEnvVar("EMAIL_FROM")) || "typer.codes <noreply@typer.codes>";

  if (apiKey) {
    try {
      const safeName = username.replace(/[<>&"]/g, "");
      const html = `
        <div style="background:#323437;color:#d1d0c5;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:32px;border-radius:12px;max-width:520px;margin:0 auto;">
          <h2 style="color:#e2b714;margin:0 0 16px;font-size:20px;font-weight:600;">typer.codes</h2>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.5;">hi ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">
            we received a request to reset your password. click the button below to choose a new one. this link expires in 30 minutes.
          </p>
          <a href="${resetUrl}" style="display:inline-block;background:#e2b714;color:#323437;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:6px;">
            reset password
          </a>
          <p style="margin:24px 0 0;font-size:12px;color:#646669;line-height:1.5;">
            if you didn't request this, you can safely ignore this email.
          </p>
        </div>
      `;
      const text = `hi ${username},\n\nreset your typer.codes password using the link below (expires in 30 minutes):\n${resetUrl}\n\nif you didn't request this, you can ignore this email.`;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "reset your typer.codes password",
          html,
          text,
        }),
      });
      return { delivered: res.ok, provider: "resend" };
    } catch (err) {
      console.error("[email] Resend delivery failed:", err);
      return { delivered: false, provider: "resend" };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(`[typer.codes] Password reset link for ${username} (${to}): ${resetUrl}`);
    return { delivered: false, provider: "console" };
  }

  return { delivered: false, provider: "none" };
}

export async function sendVerificationCodeEmail({
  to,
  username,
  code,
}: {
  to: string;
  username: string;
  code: string;
}): Promise<{ delivered: boolean; provider: "resend" | "console" | "none" }> {
  const apiKey = await getEnvVar("RESEND_API_KEY");
  const from = (await getEnvVar("EMAIL_FROM")) || "typer.codes <noreply@typer.codes>";

  if (apiKey) {
    try {
      const safeName = username.replace(/[<>&"]/g, "");
      const html = `
        <div style="background:#323437;color:#d1d0c5;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:32px;border-radius:12px;max-width:520px;margin:0 auto;">
          <h2 style="color:#e2b714;margin:0 0 16px;font-size:20px;font-weight:600;">typer.codes</h2>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.5;">hi ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">
            enter the 6-digit verification code below to finish creating your account. this code expires in 15 minutes.
          </p>
          <div style="background:#2c2e31;color:#e2b714;font-size:28px;font-weight:700;letter-spacing:8px;text-align:center;padding:16px 20px;border-radius:8px;margin:0 0 20px;">
            ${code}
          </div>
          <p style="margin:0;font-size:12px;color:#646669;line-height:1.5;">
            if you didn't start registering on typer.codes, you can safely ignore this email.
          </p>
        </div>
      `;
      const text = `hi ${username},\n\nyour typer.codes verification code is: ${code}\n\nthis code expires in 15 minutes.\n\nif you didn't request this, you can ignore this email.`;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: `${code} is your typer.codes verification code`,
          html,
          text,
        }),
      });
      return { delivered: res.ok, provider: "resend" };
    } catch (err) {
      console.error("[email] Resend verification code delivery failed:", err);
      return { delivered: false, provider: "resend" };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(`[typer.codes] Verification code for ${username} (${to}): ${code}`);
    return { delivered: false, provider: "console" };
  }

  return { delivered: false, provider: "none" };
}

export async function sendStreakReminderEmail({
  to,
  username,
  streak,
  siteUrl,
  unsubscribeUrl,
  oneClickUnsubscribeUrl,
}: {
  to: string;
  username: string;
  streak: number;
  siteUrl: string;
  unsubscribeUrl?: string;
  oneClickUnsubscribeUrl?: string;
}): Promise<{ delivered: boolean; provider: "resend" | "console" | "none" }> {
  const apiKey = await getEnvVar("RESEND_API_KEY");
  const from = (await getEnvVar("EMAIL_FROM")) || "typer.codes <noreply@typer.codes>";

  if (apiKey) {
    try {
      const safeName = username.replace(/[<>&"]/g, "");
      const safeUnsubHref = unsubscribeUrl ? unsubscribeUrl.replace(/["<>]/g, "") : "";
      const footerHtml = safeUnsubHref
        ? `you can turn off streak reminder emails anytime in your profile settings or <a href="${safeUnsubHref}" style="color:#e2b714;text-decoration:underline;">unsubscribe from streak reminders</a>.`
        : `you can turn off streak reminder emails anytime in your profile settings.`;
      const html = `
        <div style="background:#323437;color:#d1d0c5;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:32px;border-radius:12px;max-width:520px;margin:0 auto;">
          <h2 style="color:#e2b714;margin:0 0 16px;font-size:20px;font-weight:600;">typer.codes</h2>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.5;">hi ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">
            your <strong>${streak}-day</strong> coding streak is still alive — complete one quick test today to keep it going.
          </p>
          <a href="${siteUrl}" style="display:inline-block;background:#e2b714;color:#323437;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:6px;">
            keep my streak
          </a>
          <p style="margin:24px 0 0;font-size:12px;color:#646669;line-height:1.5;">
            ${footerHtml}
          </p>
        </div>
      `;
      const footerText = unsubscribeUrl
        ? `you can disable these reminders anytime in your profile settings or opt out here:\n${unsubscribeUrl}`
        : `you can disable these reminders anytime in your profile settings.`;
      const text = `hi ${username},\n\nyour ${streak}-day coding streak on typer.codes is at risk today. finish one quick test today to keep it going:\n${siteUrl}\n\n${footerText}`;

      const listUnsubTarget = oneClickUnsubscribeUrl || unsubscribeUrl;
      const emailPayload: Record<string, unknown> = {
        from,
        to: [to],
        subject: `keep your ${streak}-day typer.codes streak alive`,
        html,
        text,
      };
      if (listUnsubTarget) {
        emailPayload.headers = {
          "List-Unsubscribe": `<${listUnsubTarget}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        };
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(emailPayload),
      });
      return { delivered: res.ok, provider: "resend" };
    } catch (err) {
      console.error("[email] Resend streak reminder delivery failed:", err);
      return { delivered: false, provider: "resend" };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(
      `[typer.codes] Streak reminder for ${username} (${to}): ${streak} days${unsubscribeUrl ? ` | unsub: ${unsubscribeUrl}` : ""}`
    );
    return { delivered: false, provider: "console" };
  }

  return { delivered: false, provider: "none" };
}
