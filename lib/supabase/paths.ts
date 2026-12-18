const protectedPath = /^\/(?:cases(?:\/[\w-]+)?|(?:play|results)\/[\w-]+|mypage)\/?$/;

export function destination(value: unknown) {
  if (typeof value !== "string" || value.length > 1500) return "/cases";
  const [pathname] = value.split("?");
  if (!protectedPath.test(pathname) || /[\\#\s\p{Cc}]/u.test(value)) return "/cases";
  return value;
}

export function loginPath(path: string) {
  return "/login?next=" + encodeURIComponent(destination(path));
}

export const returnCookie = "trace-auth-next";
