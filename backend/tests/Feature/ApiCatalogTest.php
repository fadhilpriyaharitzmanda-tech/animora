<?php

namespace Tests\Feature;

use Tests\TestCase;

class ApiCatalogTest extends TestCase
{
    public function test_health_endpoint_returns_ok(): void
    {
        $response = $this->getJson('/api/health');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'ok',
                'service' => 'Animora Backend REST API',
            ]);
    }

    public function test_products_endpoint_returns_list_and_filters_by_category(): void
    {
        $response = $this->getJson('/api/products?category=Obat%20Dokter');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'slug', 'name', 'price', 'category', 'isMedicine'],
                ],
                'meta' => ['total'],
            ]);
    }

    public function test_experts_endpoint_returns_data(): void
    {
        $response = $this->getJson('/api/experts');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'specialty', 'chatRate', 'hireRate'],
                ],
            ]);
    }

    public function test_portal_login_accepts_non_admin_roles_and_rejects_admin(): void
    {
        $okResponse = $this->postJson('/api/login', [
            'role' => 'medicine_seller',
            'email' => 'apotek@animora.id',
            'password' => 'secret123',
        ]);

        $okResponse->assertStatus(200)
            ->assertJsonPath('data.role', 'medicine_seller');

        $blockedAdmin = $this->postJson('/api/login', [
            'role' => 'admin',
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);

        $blockedAdmin->assertStatus(422);
    }

    public function test_admin_login_endpoint_returns_admin_role(): void
    {
        $response = $this->postJson('/api/admin/login', [
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.role', 'admin');
    }

    public function test_register_endpoint_supports_four_roles_and_rejects_admin(): void
    {
        $okResponse = $this->postJson('/api/register', [
            'role' => 'expert',
            'name' => 'drh. Nadia Larasati',
            'email' => 'nadia@animora.id',
            'password' => 'secret123',
            'specialty' => 'Dokter Hewan Umum',
            'licenseNumber' => 'STRV-3174-2022',
        ]);

        $okResponse->assertStatus(201)
            ->assertJsonPath('data.role', 'expert')
            ->assertJsonPath('data.verificationStatus', 'pending');

        $blockedAdmin = $this->postJson('/api/register', [
            'role' => 'admin',
            'name' => 'Admin Test',
            'email' => 'admin@animora.id',
            'password' => 'secret123',
        ]);

        $blockedAdmin->assertStatus(422);
    }

    public function test_article_comment_endpoint_creates_comment(): void
    {
        $response = $this->postJson('/api/articles/mengenali-jamur-kulit-kucing-sejak-dini/comments', [
            'author' => 'Rina Kusuma',
            'role' => 'User',
            'text' => 'Tips yang sangat membantu untuk perawatan kucing rumahan.',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.author', 'Rina Kusuma');
    }
}
