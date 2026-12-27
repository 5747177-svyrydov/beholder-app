import os
from PIL import Image, ImageDraw, ImageFont

# 1. Карта соответствия ID -> Фигура и её Юникод-символ
white_pieces = [
    {"name": "W_Rook_a1",   "char": "♖"}, {"name": "W_Knight_b1", "char": "♘"},
    {"name": "W_Bishop_c1", "char": "♗"}, {"name": "W_Queen_d1",  "char": "♕"},
    {"name": "W_King_e1",   "char": "♔"}, {"name": "W_Bishop_f1", "char": "♗"},
    {"name": "W_Knight_g1", "char": "♘"}, {"name": "W_Rook_h1",   "char": "♖"},
    {"name": "W_Pawn_a2",   "char": "♙"}, {"name": "W_Pawn_b2",   "char": "♙"},
    {"name": "W_Pawn_c2",   "char": "♙"}, {"name": "W_Pawn_d2",   "char": "♙"},
    {"name": "W_Pawn_e2",   "char": "♙"}, {"name": "W_Pawn_f2",   "char": "♙"},
    {"name": "W_Pawn_g2",   "char": "♙"}, {"name": "W_Pawn_h2",   "char": "♙"}
]

black_pieces = [
    {"name": "B_Pawn_a7",   "char": "♟"}, {"name": "B_Pawn_b7",   "char": "♟"},
    {"name": "B_Pawn_c7",   "char": "♟"}, {"name": "B_Pawn_d7",   "char": "♟"},
    {"name": "B_Pawn_e7",   "char": "♟"}, {"name": "B_Pawn_f7",   "char": "♟"},
    {"name": "B_Pawn_g7",   "char": "♟"}, {"name": "B_Pawn_h7",   "char": "♟"},
    {"name": "B_Rook_a8",   "char": "♜"}, {"name": "B_Knight_b8", "char": "♞"},
    {"name": "B_Bishop_c8", "char": "♝"}, {"name": "B_Queen_d8",  "char": "♛"},
    {"name": "B_King_e8",   "char": "♚"}, {"name": "B_Bishop_f8", "char": "♝"},
    {"name": "B_Knight_g8", "char": "♞"}, {"name": "B_Rook_h8",   "char": "♜"}
]

piece_mapping = {}
for i, info in enumerate(white_pieces):
    piece_mapping[10 + i] = {"name": info["name"], "char": info["char"], "is_white": True}

for i, info in enumerate(black_pieces):
    piece_mapping[26 + i] = {"name": info["name"], "char": info["char"], "is_white": False}


def build_all_stickers(input_dir, output_dir="ready_stickers", sticker_size=400):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    for marker_id, info in piece_mapping.items():
        filename = f"marker_{marker_id:04d}.png"
        marker_path = os.path.join(input_dir, filename)
        
        if not os.path.exists(marker_path):
            print(f"Пропуск: file {filename} не найден в {input_dir}")
            continue
            
        # Создаем базовый холст наклейки
        sticker = Image.new("RGBA", (sticker_size, sticker_size), (255, 255, 255, 0))
        draw = ImageDraw.Draw(sticker)
        
        # Настройка цветов фона круга
        if info["is_white"]:
            bg_color = (250, 250, 250, 255)
            stroke_color = (0, 0, 0, 255)
            text_color = (0, 0, 0, 255)
            icon_color = (0, 0, 0, 255)       
        else:
            bg_color = (35, 35, 35, 255)
            stroke_color = (220, 220, 220, 255)
            text_color = (255, 255, 255, 255)
            icon_color = (255, 255, 255, 255) 
        
        # 1. Рисуем фоновый круг
        padding = 15
        draw.ellipse(
            [padding, padding, sticker_size - padding, sticker_size - padding], 
            fill=bg_color, outline=stroke_color, width=5
        )
        
        # Загружаем шрифты
        try:
            icon_font = ImageFont.truetype("msgothic.ttc", 45)  
            text_font = ImageFont.truetype("arial.ttf", 18)
        except IOError:
            try:
                icon_font = ImageFont.truetype("arial.ttf", 45)
                text_font = ImageFont.truetype("arial.ttf", 18)
            except IOError:
                icon_font = ImageFont.load_default()
                text_font = ImageFont.load_default()
        
        # 2. Отрисовываем маленькую иконку сверху
        icon_pos = (sticker_size // 2, 48)
        draw.text(icon_pos, info["char"], fill=icon_color, font=icon_font, anchor="mm")
        
        # Расчет геометрии маркера
        marker_size = int(sticker_size * 0.55)  # 220x220px
        half_m = marker_size // 2
        center = sticker_size // 2
        center_y = center + 5 

        # 3. ИЗМЕНЕНО: Сделали жирную, толстую белую рамку для черных наклеек
        if not info["is_white"]:
            border_padding = 25  # Значительно увеличили отступ (было 8)
            draw.rectangle(
                [
                    center - half_m - border_padding, 
                    center_y - half_m - border_padding, 
                    center + half_m + border_padding, 
                    center_y + half_m + border_padding
                ],
                fill=(255, 255, 255, 255)
            )
        
        # Накладываем сам ArUco маркер
        marker = Image.open(marker_path).convert("RGBA")
        marker = marker.resize((marker_size, marker_size), Image.Resampling.NEAREST)
        
        marker_pos = (center - half_m, center_y - half_m)
        sticker.paste(marker, marker_pos, marker)
        
        # 4. Добавляем текстовые подписи внизу
        display_text = f"{info['name']}"
        id_text = f"ID: {marker_id}"
        
        draw.text((sticker_size // 2, sticker_size - 65), display_text, fill=text_color, font=text_font, anchor="mm")
        draw.text((sticker_size // 2, sticker_size - 38), id_text, fill=text_color, font=text_font, anchor="mm")
        
        output_filename = f"id{marker_id}_{info['name']}.png"
        sticker.save(os.path.join(output_dir, output_filename), "PNG")
        
    print(f"\nГотово! Черные маркеры получили очень толстую рамку контраста.")


if __name__ == "__main__":
    target_dir = os.path.join("Markers", "generated-app")
    build_all_stickers(input_dir=target_dir)