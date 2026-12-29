CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`details` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dishes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`details` text NOT NULL,
	`price` integer NOT NULL,
	`photo` text NOT NULL,
	`rev` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`k` text PRIMARY KEY NOT NULL,
	`v` text NOT NULL
);
