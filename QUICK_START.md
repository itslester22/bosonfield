# ⚡ QUICK START CHEAT SHEET

## The 3 Gemini Conversations You Need

```
┌─────────────────────────────────────────────────────────┐
│  CONVERSATION 1 — IDEA GENERATOR                       │
│                                                         │
│  INPUT:  Character Image + Idea                         │
│  PASTE:  prompts/STEP1_idea_generator.md                │
│  OUTPUT: 6 Image Prompts                                │
│                                                         │
│  → Then generate 6 images using each prompt             │
│    + your character image                               │
└──────────────────────┬──────────────────────────────────┘
                       │ 6 scene images
                       ▼
┌─────────────────────────────────────────────────────────┐
│  CONVERSATION 2 — SCRIPT WRITER                         │
│                                                         │
│  INPUT:  Each scene image (one at a time)               │
│  PASTE:  prompts/STEP2_script_writer.md                 │
│  OUTPUT: 6 Scripts (10 sec each)                        │
│                                                         │
│  → Save to output/scripts/                              │
└──────────────────────┬──────────────────────────────────┘
                       │ 6 scripts
                       ▼
┌─────────────────────────────────────────────────────────┐
│  CONVERSATION 3 — VIDEO PROMPTER                        │
│                                                         │
│  INPUT:  Each scene image (one at a time)               │
│  PASTE:  prompts/STEP3_video_prompter.md                │
│  OUTPUT: 6 Video Prompts (for Veo/Runway/Kling)         │
│                                                         │
│  → Use each prompt + image in video generator           │
└──────────────────────┬──────────────────────────────────┘
                       │ 6 video clips
                       ▼
┌─────────────────────────────────────────────────────────┐
│  FINAL — EDIT & ASSEMBLE                                │
│                                                         │
│  Combine 6 clips + voiceover + music                    │
│  in CapCut / DaVinci Resolve                            │
│  = 60-second video! 🎬                                  │
└─────────────────────────────────────────────────────────┘
```

## Step-by-Step Checklist

- [ ] Fill in `templates/idea.md` with your video idea
- [ ] Put your skeleton character image in `character/`
- [ ] **Conv 1**: Upload character + paste STEP1 prompt + idea → Get 6 image prompts
- [ ] Generate 6 images (using prompts + character image) → Save to `output/scene_images/`
- [ ] **Conv 2**: Paste STEP2 prompt → Feed each image → Get 6 scripts
- [ ] **Conv 3**: Paste STEP3 prompt → Feed each image → Get 6 video prompts
- [ ] Generate 6 videos (using prompts + scene images) → 10s each
- [ ] Assemble in video editor → Done! 🎉

## Free Tools You Can Use

| Step              | Free Tool                          |
|-------------------|------------------------------------|
| Image Generation  | Gemini (native), ChatGPT free      |
| Video Generation  | Veo 3 (in Gemini), Kling free tier |
| Voiceover         | Google TTS, ElevenLabs free tier    |
| Video Editing     | CapCut (free), DaVinci Resolve      |
