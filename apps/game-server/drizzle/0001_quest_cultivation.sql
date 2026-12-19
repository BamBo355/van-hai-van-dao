ALTER TABLE "characters" ADD COLUMN "cultivation_exp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "quest_state" varchar(16) DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "quest_progress" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "quest_harvested" varchar(128) DEFAULT '' NOT NULL;