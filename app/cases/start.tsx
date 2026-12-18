"use client";

import { useFormStatus } from "react-dom";
import { Button, Icon } from "../ui";

export default function Start({previous}:{previous:boolean}) {
  const {pending} = useFormStatus();
  return <Button type="submit" disabled={pending} className={previous?"secondary":""}>
    {pending ? "회차 생성 중…" : previous ? "새 게임 시작" : "게임 시작"} <Icon name="arrow"/>
  </Button>;
}
