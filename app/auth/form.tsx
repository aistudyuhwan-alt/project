"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, Notice, Title } from "../ui";
import { authenticate } from "./actions";

type Props = { signup: boolean; next: string; expired:boolean; callbackFailed: boolean };

export default function AuthForm({ signup, next, expired, callbackFailed }: Props) {
  const [message, action, pending] = useActionState(authenticate, "");
  const label = signup ? "회원가입" : "로그인";
  const suffix = "?next=" + encodeURIComponent(next);
  if (message === "confirm") return <main className="panel auth stack">
    <Title tag="TRACE / EMAIL">이메일을 확인하세요</Title>
    <Notice>아직 로그인되지 않았습니다. 가입한 브라우저에서 인증 메일의 링크를 열어 주세요.</Notice>
    <p>메일이 없다면 스팸함을 확인하세요. 이미 가입한 주소라면 기존 계정으로 로그인해 주세요.</p>
    <Link href={"/login" + suffix}>로그인으로 이동 →</Link>
  </main>;

  return <main className="panel auth stack">
    <Title tag="TRACE / ACCOUNT">{label}</Title>
    {expired && !message && <Notice error>로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요.</Notice>}
    {callbackFailed && !message && <Notice error>인증 링크가 만료되었거나 다른 브라우저에서 열렸습니다. 인증을 마쳤다면 이메일과 비밀번호로 로그인하세요.</Notice>}
    <form className="stack" action={action}>
      <input type="hidden" name="mode" value={signup ? "signup" : "login"}/>
      <input type="hidden" name="next" value={next}/>
      {signup && <Field name="nickname" label="닉네임" autoComplete="nickname" required maxLength={30} placeholder="수사에 사용할 이름"/>}
      <Field name="email" type="email" label="이메일" autoComplete="email" maxLength={254} required placeholder="name@example.com"/>
      <Field name="password" type="password" label="비밀번호" required minLength={signup ? 8 : 1} maxLength={256}
        autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "8자 이상 입력" : "비밀번호 입력"}/>
      {signup && <Field name="confirm" type="password" label="비밀번호 확인" autoComplete="new-password" required maxLength={256} placeholder="비밀번호 다시 입력"/>}
      {message && !pending && <Notice error>{message}</Notice>}
      <Button type="submit" disabled={pending}>{pending ? "확인 중…" : label}</Button>
    </form>
    <Link href={(signup ? "/login" : "/signup") + suffix}>
      {signup ? "이미 계정이 있나요? 로그인" : "처음 방문하셨나요? 회원가입"}
    </Link>
  </main>;
}
