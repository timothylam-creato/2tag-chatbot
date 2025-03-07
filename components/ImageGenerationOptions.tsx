import React from "react";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export interface ImageGenerationOptions {
  style?: string;
  aspectRatio?: string;
}

const IMAGE_STYLES = [
  { value: "realistic", label: "Realistic" },
  { value: "anime", label: "Anime" },
  { value: "digital-art", label: "Digital Art" },
  { value: "oil-painting", label: "Oil Painting" },
  { value: "watercolor", label: "Watercolor" },
  { value: "pixel-art", label: "Pixel Art" },
  { value: "sketch", label: "Sketch" },
  { value: "comic", label: "Comic" },
  { value: "3d-render", label: "3D Render" },
];
const ASPECT_RATIOS = [
  { value: "1:1", label: "Square (1:1) - 1024x1024" },
  { value: "4:3", label: "Standard (4:3) - 1024x768" },
  { value: "3:4", label: "Portrait (3:4) - 768x1024" },
  { value: "16:9", label: "Widescreen (16:9) - 1024x576" },
  { value: "9:16", label: "Portrait (9:16) - 576x1024" },
];

interface ImageGenerationOptionsProps {
  options: ImageGenerationOptions;
  onChange: (options: ImageGenerationOptions) => void;
  onClose: () => void;
}

export function ImageGenerationOptionsPanel({
  options,
  onChange,
  onClose,
}: ImageGenerationOptionsProps) {
  return (
    <div className="p-4 border shadow-sm z-10 rounded-lg space-y-4 bg-background">
      <h3 className="font-medium text-sm">Image Generation Options</h3>

      <div className="space-y-2">
        <Label htmlFor="style">Image Style</Label>
        <Select
          value={options.style}
          onValueChange={(value: string) =>
            onChange({ ...options, style: value })
          }
        >
          <SelectTrigger id="style" className="w-full">
            <SelectValue placeholder="Select style" />
          </SelectTrigger>
          <SelectContent>
            {IMAGE_STYLES.map((style) => (
              <SelectItem key={style.value} value={style.value}>
                {style.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="aspectRatio">Aspect Ratio</Label>
        <Select
          value={options.aspectRatio}
          onValueChange={(value: string) =>
            onChange({ ...options, aspectRatio: value })
          }
        >
          <SelectTrigger id="aspectRatio" className="w-full">
            <SelectValue placeholder="Select aspect ratio" />
          </SelectTrigger>
          <SelectContent>
            {ASPECT_RATIOS.map((ratio) => (
              <SelectItem key={ratio.value} value={ratio.value}>
                {ratio.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
