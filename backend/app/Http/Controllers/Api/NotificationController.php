<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * List notifications belonging to the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $items = $user->notifications()->latest()->limit(50)->get()->map(fn ($notification) => [
            'id' => $notification->id,
            'type' => $notification->type,
            'data' => $notification->data,
            'readAt' => $notification->read_at?->toIso8601String(),
            'createdAt' => $notification->created_at?->toIso8601String(),
        ])->values()->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'unreadCount' => $user->unreadNotifications()->count(),
            ],
        ]);
    }

    /**
     * Mark one notification (or all when id === 'all') as read.
     */
    public function markRead(Request $request, string $id): JsonResponse
    {
        $user = $request->user();

        if ($id === 'all') {
            $user->unreadNotifications()->update(['read_at' => now()]);

            return response()->json(['message' => 'Semua notifikasi ditandai telah dibaca.']);
        }

        $notification = $user->notifications()->where('id', $id)->first();
        if (! $notification) {
            return response()->json(['message' => 'Notifikasi tidak ditemukan.'], 404);
        }

        $notification->markAsRead();

        return response()->json(['message' => 'Notifikasi ditandai telah dibaca.']);
    }
}
