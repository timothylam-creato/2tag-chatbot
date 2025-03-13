import { createTweet } from "@/lib/createTweet";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { text, image_url } = await request.json();
  const tweet = await createTweet(text, image_url);
  return NextResponse.json(tweet);
}
