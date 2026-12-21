-- CreateTable
CREATE TABLE `parents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(100) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('parent', 'admin') NOT NULL DEFAULT 'parent',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `parents_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `child_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parent_id` INTEGER NOT NULL,
    `nickname` VARCHAR(50) NOT NULL,
    `avatar` VARCHAR(30) NOT NULL,
    `age_range_id` INTEGER NOT NULL,
    `session_limit_min` INTEGER NOT NULL DEFAULT 20,

    INDEX `child_profiles_parent_id_idx`(`parent_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `age_ranges` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(20) NOT NULL,
    `min_age` INTEGER NOT NULL,
    `max_age` INTEGER NOT NULL,

    UNIQUE INDEX `age_ranges_label_key`(`label`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rooms` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_code` VARCHAR(10) NOT NULL,
    `child_id` INTEGER NOT NULL,
    `status` ENUM('waiting', 'connected', 'closed') NOT NULL DEFAULT 'waiting',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `rooms_room_code_key`(`room_code`),
    INDEX `rooms_child_id_idx`(`child_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `screen_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `child_id` INTEGER NOT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ended_at` DATETIME(3) NULL,
    `end_reason` ENUM('timeout', 'parent_end', 'story_end') NULL,

    INDEX `screen_sessions_child_id_started_at_idx`(`child_id`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `owner_parent_id` INTEGER NULL,
    `title` VARCHAR(100) NOT NULL,
    `cover_url` VARCHAR(255) NOT NULL,
    `age_range_id` INTEGER NOT NULL,
    `status` ENUM('draft', 'published') NOT NULL DEFAULT 'draft',

    INDEX `stories_owner_parent_id_idx`(`owner_parent_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `story_parts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `story_id` INTEGER NOT NULL,
    `order_no` INTEGER NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `mission_id` INTEGER NOT NULL,

    UNIQUE INDEX `story_parts_story_id_order_no_key`(`story_id`, `order_no`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `missions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `category_id` INTEGER NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `voice_url` VARCHAR(255) NOT NULL,
    `icon_url` VARCHAR(255) NOT NULL,
    `est_minutes` INTEGER NOT NULL DEFAULT 1,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mission_categories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,

    UNIQUE INDEX `mission_categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mission_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `child_id` INTEGER NOT NULL,
    `part_id` INTEGER NOT NULL,
    `mission_id` INTEGER NOT NULL,
    `status` ENUM('pending', 'confirmed') NOT NULL DEFAULT 'pending',
    `confirmed_at` DATETIME(3) NULL,

    INDEX `mission_logs_child_id_idx`(`child_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `story_scenes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `part_id` INTEGER NOT NULL,
    `order_no` INTEGER NOT NULL,
    `image_url` VARCHAR(255) NOT NULL,
    `audio_url` VARCHAR(255) NOT NULL,
    `narration` VARCHAR(300) NULL,

    UNIQUE INDEX `story_scenes_part_id_order_no_key`(`part_id`, `order_no`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `listen_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `part_id` INTEGER NOT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,

    INDEX `listen_logs_session_id_idx`(`session_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `child_profiles` ADD CONSTRAINT `child_profiles_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `parents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `child_profiles` ADD CONSTRAINT `child_profiles_age_range_id_fkey` FOREIGN KEY (`age_range_id`) REFERENCES `age_ranges`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_child_id_fkey` FOREIGN KEY (`child_id`) REFERENCES `child_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `screen_sessions` ADD CONSTRAINT `screen_sessions_child_id_fkey` FOREIGN KEY (`child_id`) REFERENCES `child_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stories` ADD CONSTRAINT `stories_owner_parent_id_fkey` FOREIGN KEY (`owner_parent_id`) REFERENCES `parents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stories` ADD CONSTRAINT `stories_age_range_id_fkey` FOREIGN KEY (`age_range_id`) REFERENCES `age_ranges`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `story_parts` ADD CONSTRAINT `story_parts_story_id_fkey` FOREIGN KEY (`story_id`) REFERENCES `stories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `story_parts` ADD CONSTRAINT `story_parts_mission_id_fkey` FOREIGN KEY (`mission_id`) REFERENCES `missions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `missions` ADD CONSTRAINT `missions_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `mission_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mission_logs` ADD CONSTRAINT `mission_logs_child_id_fkey` FOREIGN KEY (`child_id`) REFERENCES `child_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mission_logs` ADD CONSTRAINT `mission_logs_part_id_fkey` FOREIGN KEY (`part_id`) REFERENCES `story_parts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mission_logs` ADD CONSTRAINT `mission_logs_mission_id_fkey` FOREIGN KEY (`mission_id`) REFERENCES `missions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `story_scenes` ADD CONSTRAINT `story_scenes_part_id_fkey` FOREIGN KEY (`part_id`) REFERENCES `story_parts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `listen_logs` ADD CONSTRAINT `listen_logs_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `screen_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `listen_logs` ADD CONSTRAINT `listen_logs_part_id_fkey` FOREIGN KEY (`part_id`) REFERENCES `story_parts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
