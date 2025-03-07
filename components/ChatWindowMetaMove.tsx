"use client";

import { type Message } from "ai";
import { useChat } from "ai/react";
import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { toast } from "sonner";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";

import { IntermediateStep } from "./IntermediateStep";
import { Button } from "./ui/button";
import { ArrowDown, LoaderCircle, Paperclip, Settings } from "lucide-react";
import { Checkbox } from "./ui/checkbox";
import { UploadDocumentsForm } from "./UploadDocumentsForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { cn } from "@/utils/cn";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { ChatMessageMetaMove } from "./ChatMessageMetaMove";
import { useTheme } from "next-themes";
import { TransactionState } from "./hooks/useChain";
import {
  ImageGenerationOptionsPanel,
  ImageGenerationOptions,
} from "./ImageGenerationOptions";

function ChatMessages(props: {
  messages: Message[];
  emptyStateComponent: ReactNode;
  sourcesForMessages: Record<string, any>;
  aiEmoji?: string;
  className?: string;
  tool?: string;
  transactionState?: TransactionState;
}) {
  return (
    <div className="flex flex-col max-w-[768px] mx-auto pb-12 w-full">
      {props.messages.map((m, i) => {
        if (m.role === "system") {
          return <IntermediateStep key={m.id} message={m} />;
        }

        const sourceKey = (props.messages.length - 1 - i).toString();
        return (
          <ChatMessageMetaMove
            key={m.id}
            message={m}
            aiEmoji={props.aiEmoji}
            sources={props.sourcesForMessages[sourceKey]}
          />
        );
      })}
    </div>
  );
}

export function ChatInput(props: {
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onStop?: () => void;
  value: string;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  loading?: boolean;
  placeholder?: string;
  children?: ReactNode;
  className?: string;
  actions?: ReactNode;
  onImageOptionsClick?: () => void;
  showImageOptions?: boolean;
  transactionState?: {
    isSubmitting: boolean;
    transactionHash: string | null;
    deployMessage: string | null;
    error: string | null;
  };
}) {
  const disabled = props.loading && props.onStop == null;

  return (
    <form
      onSubmit={(e) => {
        e.stopPropagation();
        e.preventDefault();

        if (props.loading) {
          props.onStop?.();
        } else {
          props.onSubmit(e);
        }
      }}
      className={cn("flex w-full flex-col", props.className)}
    >
      <div className="border border-input bg-secondary rounded-lg flex flex-col gap-2 max-w-[768px] w-full mx-auto">
        <textarea
          value={props.value}
          placeholder={props.placeholder}
          onChange={props.onChange}
          className="border-none outline-none bg-transparent p-4 w-full resize-none"
          rows={3}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              props.onSubmit(e as unknown as FormEvent<HTMLFormElement>);
            }
          }}
        />

        <div className="flex justify-between ml-4 mr-2 mb-2">
          <div className="flex gap-3">
            {props.children}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="flex items-center gap-1 text-xs"
              onClick={props.onImageOptionsClick}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Image Options {props.showImageOptions ? "▲" : "▼"}</span>
            </Button>
          </div>

          <div className="flex gap-2 self-end">
            {props.actions}
            <Button type="submit" className="self-end" disabled={disabled}>
              {props.loading ? (
                <span role="status" className="flex justify-center">
                  <LoaderCircle className="animate-spin" />
                  <span className="sr-only">Loading...</span>
                </span>
              ) : (
                <span>Send</span>
              )}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function ScrollToBottom(props: { className?: string }) {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();

  if (isAtBottom) return null;
  return (
    <Button
      variant="outline"
      className={props.className}
      onClick={() => scrollToBottom()}
    >
      <ArrowDown className="w-4 h-4" />
      <span>Scroll to bottom</span>
    </Button>
  );
}

function StickyToBottomContent(props: {
  content: ReactNode;
  footer?: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const context = useStickToBottomContext();

  // scrollRef will also switch between overflow: unset to overflow: auto
  return (
    <div
      ref={context.scrollRef}
      style={{ width: "100%", height: "100%" }}
      className={cn("grid grid-rows-[1fr,auto]", props.className)}
    >
      <div ref={context.contentRef} className={props.contentClassName}>
        {props.content}
      </div>

      {props.footer}
    </div>
  );
}

export function ChatLayout(props: { content: ReactNode; footer: ReactNode }) {
  return (
    <StickToBottom>
      <StickyToBottomContent
        className="absolute inset-0"
        contentClassName="py-8 px-2"
        content={props.content}
        footer={
          <div className="sticky bottom-8 px-2">
            <ScrollToBottom className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4" />
            {props.footer}
          </div>
        }
      />
    </StickToBottom>
  );
}

export function ChatWindowMetaMove(props: {
  endpoint: string;
  emptyStateComponent: ReactNode;
  placeholder?: string;
  emoji?: string;
  showIngestForm?: boolean;
  showIntermediateStepsToggle?: boolean;
}) {
  const [showIntermediateSteps, setShowIntermediateSteps] = useState(
    !!props.showIntermediateStepsToggle,
  );
  const [intermediateStepsLoading, setIntermediateStepsLoading] =
    useState(false);

  const transactionProcessedRef = useRef<Set<string>>(new Set());
  const [lastProcessedMessageId, setLastProcessedMessageId] = useState<
    string | null
  >(null);

  // Add state for image generation options
  const [showImageOptions, setShowImageOptions] = useState(false);
  const [imageOptions, setImageOptions] = useState<ImageGenerationOptions>({
    style: undefined,
    aspectRatio: undefined,
  });

  // Detect if the input is about image generation
  const isImageGenerationPrompt = (input: string) => {
    return (
      input.toLowerCase().includes("generate") &&
      input.toLowerCase().includes("image")
    );
  };

  const presetInputs = [
    {
      label: "🎯 Generate Hashtags",
      value: "Generate relevant hashtags of Crypto",
    },
    {
      label: "🌟 Generate Image",
      value: "Generate an image about Crypto",
    },
    {
      label: "💡Create Tweet",
      value: "Create a tweet about Crypto",
    },
    {
      label: "🤔 View NFTs",
      value: "List all my NFTs",
    },
  ];

  const [sourcesForMessages, setSourcesForMessages] = useState<
    Record<string, any>
  >({});
  const { account } = useWallet();
  const { theme } = useTheme();
  const chat = useChat({
    api: props.endpoint,
    body: {
      account: account !== null ? account : undefined,
      imageOptions: imageOptions,
    },
    onResponse(response) {
      const sourcesHeader = response.headers.get("x-sources");
      const sources = sourcesHeader
        ? JSON.parse(Buffer.from(sourcesHeader, "base64").toString("utf8"))
        : [];

      const messageIndexHeader = response.headers.get("x-message-index");
      if (sources.length && messageIndexHeader !== null) {
        setSourcesForMessages({
          ...sourcesForMessages,
          [messageIndexHeader]: sources,
        });
      }
    },
    streamMode: "text",
    onError: (e) =>
      toast.error(`Error while processing your request`, {
        description: e.message,
      }),
  });

  // Improved transaction processing logic

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (chat.isLoading || intermediateStepsLoading) return;

    // Check if this is an image generation prompt and modify it with the options
    let inputText = chat.input;
    if (imageOptions.style || imageOptions.aspectRatio) {
      try {
        // Create a JSON object with the prompt and options
        const promptWithOptions = {
          prompt: inputText,
          style: imageOptions.style,
          aspectRatio: imageOptions.aspectRatio,
        };

        // Convert to JSON string
        inputText = JSON.stringify(promptWithOptions);
        chat.setInput(inputText);
      } catch (error) {
        console.error("Error formatting image generation prompt:", error);
      }
    }

    if (!showIntermediateSteps) {
      // Use the modified input
      const originalInput = chat.input;
      chat.setInput(inputText);
      // Submit the form
      chat.handleSubmit(e);

      // Restore the original input for display purposes
      chat.setInput(originalInput);
      return;
    }

    // Some extra work to show intermediate steps properly
    setIntermediateStepsLoading(true);

    chat.setInput("");
    const messagesWithUserReply = chat.messages.concat({
      id: chat.messages.length.toString(),
      content: chat.input, // Use original input for display
      role: "user",
    });
    chat.setMessages(messagesWithUserReply);

    const response = await fetch(props.endpoint, {
      method: "POST",
      body: JSON.stringify({
        messages: [
          ...chat.messages,
          {
            id: chat.messages.length.toString(),
            content: inputText, // Use modified input for processing
            role: "user",
          },
        ],
        show_intermediate_steps: true,
      }),
    });
    const json = await response.json();
    setIntermediateStepsLoading(false);

    if (!response.ok) {
      toast.error(`Error while processing your request`, {
        description: json.error,
      });
      return;
    }

    const responseMessages: Message[] = json.messages;

    // Represent intermediate steps as system messages for display purposes
    // TODO: Add proper support for tool messages
    const toolCallMessages = responseMessages.filter(
      (responseMessage: Message) => {
        return (
          (responseMessage.role === "assistant" &&
            !!responseMessage.tool_calls?.length) ||
          responseMessage.role === "tool"
        );
      },
    );

    const intermediateStepMessages = [];
    for (let i = 0; i < toolCallMessages.length; i += 2) {
      const aiMessage = toolCallMessages[i];
      const toolMessage = toolCallMessages[i + 1];
      intermediateStepMessages.push({
        id: (messagesWithUserReply.length + i / 2).toString(),
        role: "system" as const,
        content: JSON.stringify({
          action: aiMessage.tool_calls?.[0],
          observation: toolMessage.content,
        }),
      });
    }
    const newMessages = messagesWithUserReply;
    for (const message of intermediateStepMessages) {
      newMessages.push(message);
      chat.setMessages([...newMessages]);
      await new Promise((resolve) =>
        setTimeout(resolve, 1000 + Math.random() * 1000),
      );
    }

    chat.setMessages([
      ...newMessages,
      {
        id: newMessages.length.toString(),
        content: responseMessages[responseMessages.length - 1].content,
        role: "assistant",
      },
    ]);
  }

  return (
    <ChatLayout
      content={
        chat.messages.length === 0 ? (
          <div className="flex flex-col items-center gap-4 w-full">
            {props.emptyStateComponent}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 w-full max-w-2xl px-4">
              {presetInputs.map((preset, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="w-full min-h-[120px] p-4 h-auto text-left flex flex-col items-start gap-2 hover:bg-secondary/80 transition-colors overflow-hidden border-border"
                  onClick={() => {
                    chat.setInput(preset.value);
                    // Show image options if this is an image generation preset
                    if (preset.label.includes("Generate Image")) {
                      setShowImageOptions(true);
                    }
                  }}
                >
                  <span className="font-semibold text-base w-full break-words text-foreground">
                    {preset.label}
                  </span>
                  <span className="text-sm text-muted-foreground w-full flex-wrap line-clamp-2 whitespace-pre-wrap">
                    {preset.value}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <ChatMessages
            aiEmoji={props.emoji}
            messages={chat.messages}
            emptyStateComponent={props.emptyStateComponent}
            sourcesForMessages={sourcesForMessages}
          />
        )
      }
      footer={
        <>
          {showImageOptions && (
            <div className="mb-4 max-w-[768px] mx-auto w-full">
              <ImageGenerationOptionsPanel
                options={imageOptions}
                onChange={setImageOptions}
                onClose={() => setShowImageOptions(false)}
              />
            </div>
          )}
          <ChatInput
            value={chat.input}
            onChange={(e) => {
              chat.handleInputChange(e);
              // Check if this is an image generation prompt
            }}
            onSubmit={sendMessage}
            loading={chat.isLoading || intermediateStepsLoading}
            placeholder={props.placeholder ?? "What's it like to be a pirate?"}
            onImageOptionsClick={() => setShowImageOptions(!showImageOptions)}
            showImageOptions={showImageOptions}
            actions={
              imageOptions.style || imageOptions.aspectRatio ? (
                <div className="flex items-center text-xs text-muted-foreground">
                  <span>
                    Style:{" "}
                    <span className="font-medium">{imageOptions.style}</span>
                  </span>
                  <span className="mx-2">•</span>
                  <span>
                    Ratio:{" "}
                    <span className="font-medium">
                      {imageOptions.aspectRatio}
                    </span>
                  </span>
                </div>
              ) : null
            }
          >
            {props.showIngestForm && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    className="pl-2 pr-3 -ml-2"
                    disabled={chat.messages.length !== 0}
                  >
                    <Paperclip className="size-4" />
                    <span>Upload document</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Upload document</DialogTitle>
                    <DialogDescription>
                      Upload a document to use for the chat.
                    </DialogDescription>
                  </DialogHeader>
                  <UploadDocumentsForm />
                </DialogContent>
              </Dialog>
            )}

            {props.showIntermediateStepsToggle && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show_intermediate_steps"
                  name="show_intermediate_steps"
                  checked={showIntermediateSteps}
                  disabled={chat.isLoading || intermediateStepsLoading}
                  onCheckedChange={(e) => setShowIntermediateSteps(!!e)}
                />
                <label htmlFor="show_intermediate_steps" className="text-sm">
                  Show intermediate steps
                </label>
              </div>
            )}
          </ChatInput>
        </>
      }
    />
  );
}
