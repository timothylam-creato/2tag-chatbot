import { headers } from "next/headers";
import TwitterApi from "twitter-api-v2";

export const createTweet = async (text: string, image_url: string) => {
  try {
    // Parse the request body
    if (!text) {
      return { error: "Tweet text is required" };
    }
    // Initialize Twitter client with explicit API version
    const client = new TwitterApi({
      appKey: process.env.TWITTER_API_KEY as string,
      appSecret: process.env.TWITTER_API_SECRET as string,
      accessToken: process.env.TWITTER_ACCESS_TOKEN as string,
      accessSecret: process.env.TWITTER_ACCESS_SECRET as string,
    });

    // Get the read-write client
    const rwClient = client.readWrite;

    try {
      // Verify credentials to check if they're valid
      const verifyResponse = await rwClient.v1.verifyCredentials();
      console.log("Credentials verified:", verifyResponse.screen_name);
    } catch (verifyError) {
      console.error("Failed to verify Twitter credentials:", verifyError);
      return {
        error: "Failed to verify Twitter credentials",
        details: verifyError,
      };
    }

    let media: any;

    if (image_url) {
      try {
        // Fetch the image
        const imageResponse = await fetch(image_url);
        if (!imageResponse.ok) {
          throw new Error(
            `Failed to fetch image: ${imageResponse.status} ${imageResponse.statusText}`,
          );
        }

        const imageResponseBuffer = await imageResponse.arrayBuffer();
        const imageBuffer = Buffer.from(imageResponseBuffer);

        // Upload media
        media = await rwClient.v1.uploadMedia(imageBuffer, {
          type: "image/png",
        });
      } catch (mediaError) {
        console.error("Error uploading media:", mediaError);
        // Continue without media if there's an error
      }
    }

    // Post the tweet
    let response: any;
    try {
      let formattedText = text.replace(/\n/g, "");
      // ensure text is under 280 characters
      if (formattedText.length > 280) {
        formattedText = formattedText.slice(0, 280);
      }
      if (media) {
        console.log("Media uploaded successfully, ID:", media);
        console.log("Posting tweet with media:", {
          text: formattedText,
          media_ids: [media],
        });
        response = await rwClient.v2.tweet(formattedText, {
          media: {
            media_ids: [media],
          },
        });
      }
      console.log("Tweet posted successfully:", response);
      return response;
    } catch (tweetError: any) {
      console.error("Error posting tweet:", JSON.stringify(tweetError));

      return { error: "Failed to post tweet", details: tweetError };
    }
  } catch (error: any) {
    console.error("Error in createTweet function:", JSON.stringify(error));
    return { error: "Tweet creation failed", details: error };
  }
};
