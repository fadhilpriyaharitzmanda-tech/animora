<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class PlatformStatusNotification extends Notification
{
    /**
     * Create a new platform notification instance.
     *
     * @param  array<string, mixed>  $meta
     */
    public function __construct(
        public string $title,
        public string $message,
        public string $category = 'system',
        public array $meta = [],
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification stored in database.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'title' => $this->title,
            'message' => $this->message,
            'category' => $this->category,
            'meta' => $this->meta,
        ];
    }
}
