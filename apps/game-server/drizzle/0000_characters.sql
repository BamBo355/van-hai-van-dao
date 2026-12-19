CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(32) NOT NULL,
	"name_key" varchar(32) NOT NULL,
	"robe_color" varchar(32) NOT NULL,
	"realm" varchar(32) DEFAULT 'luyen-khi' NOT NULL,
	"realm_stage" integer DEFAULT 1 NOT NULL,
	"last_x" double precision DEFAULT 0 NOT NULL,
	"last_y" double precision DEFAULT 20 NOT NULL,
	"last_z" double precision DEFAULT 40 NOT NULL,
	"last_yaw" double precision DEFAULT 0 NOT NULL,
	"last_mode" varchar(16) DEFAULT 'flying' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "characters_name_key_unique" UNIQUE("name_key")
);
