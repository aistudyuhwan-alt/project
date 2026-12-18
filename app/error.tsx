"use client";
import {Button,Notice} from "./ui";
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="wrap page stack"><Notice error>화면을 불러오지 못했습니다.</Notice><Button onClick={reset}>다시 시도</Button></main>}
