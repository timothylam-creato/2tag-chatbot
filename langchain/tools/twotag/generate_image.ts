/**
 * generate image from 2tag
 * @param prompt prompt
 * @param account user address
 * @param style style
 * @param aspectRatio aspectRatio
 * @returns image url
 *
 */

export async function generate_image(
  prompt: string,
  account: string,
  style?: string,
  aspectRatio?: string,
): Promise<string> {
  try {
    const mediaService = `${process.env.IMAGE_GENERATION_END_POINT}/api/metamove/image/prompt`;

    const aspect_ratio = aspectRatio || `4:3`;
    const negative_prompt = "no text, no watermark, no logo";

    // Prepare the request body
    const requestBody: any = {
      prompt: style ? `${prompt}, style: ${style} ${negative_prompt}` : prompt,
      user_id: account,
      aspect_ratio,
    };

    console.log("Request Body:", requestBody);
    // Convert the request body to JSON string
    const response = await fetch(mediaService, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    const image = await response.json();

    const result: string = image.image_url;

    return result;
  } catch (error: any) {
    throw new Error(`generate image failed: ${error.message}`);
  }
}
