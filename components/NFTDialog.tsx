import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tweet } from "@/langchain/function/twotag/get_twotag_nft";
import { toast } from "sonner";
import Image from "next/image";
const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied nft id to clipboard!");
  } catch (error) {
    console.error("Copy error:", error);
    toast.error("Failed to copy!");
  }
};

const NFTDialog = (props: { nft: Tweet; children: React.ReactNode }) => {
  return (
    <Dialog>
      <DialogTrigger asChild>{props.children}</DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>NFT: {props.nft.token_name}</DialogTitle>
          <DialogDescription>
            {props.nft.text}
            <br />
            Owner: {props.nft.owner}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <Image
            src={
              props.nft.token_uri.startsWith("http")
                ? props.nft.token_uri
                : "/placeholder.jpg"
            }
            alt={props.nft.token_name || "NFT Image"}
            width={300}
            height={300}
            className="rounded-lg mb-2 object-cover"
          />
          <div className="grid grid-cols-3 gap-2">
            <div className="font-medium col-span-1">Deploy Date:</div>
            <div className="col-span-2">
              {new Date(props.nft.deploy_Date * 1000).toLocaleDateString()}
            </div>
            <div className="font-medium col-span-1">Owner:</div>
            <div className="truncate col-span-2">{props.nft.owner}</div>
            <div className="font-medium col-span-1">Token ID:</div>
            <div className="truncate col-span-2">{props.nft.token_id}</div>
            <div className="font-medium col-span-1">Tag:</div>
            <div className="col-span-2">
              {props.nft.tag.map((tag) => `${tag}`).join(" ")}
            </div>
            <div className="font-medium col-span-1">Token Name:</div>
            <div className="col-span-2">{props.nft.token_name}</div>
          </div>
          <Button onClick={() => copyToClipboard(props.nft.token_id)}>
            Copy Token ID
          </Button>
          <Button onClick={() => copyToClipboard(props.nft.tag.join(" "))}>
            Copy Hashtags
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NFTDialog;
