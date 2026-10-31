"""
Procedurally generated demo products for `seed_demo --products N`.

Each Template describes one kind of product (smartphones, kettles, jeans...)
with real brands and model lines at typical Kampala prices. Products are
brand x model x axis (usually a colour), and `options` become variants of a
single product (storage, size...). A fixed random seed makes runs repeatable.
Prices are illustrative, not quotes.
"""

import random
from dataclasses import dataclass, field
from datetime import timedelta

from django.utils import timezone
from django.utils.text import slugify

COLOURS = ["Black", "White", "Blue", "Grey", "Silver", "Red", "Green", "Navy", "Pink", "Gold", "Brown", "Beige", "Purple"]
SHOE_SIZES = ["39", "40", "41", "42", "43", "44", "45"]
CLOTHING_SIZES = ["S", "M", "L", "XL", "XXL"]


@dataclass
class Template:
    category: str  # category slug
    name: str  # format string: {brand} {model} {axis}
    photo: str  # photo group (see demo.images.CURATED_GROUPS / manifest)
    # brand display name (or None for unbranded) -> [(model, base price UGX) or (model, price, photo group)]
    makes: dict
    axis: list = field(default_factory=lambda: [("", 1.0)])  # separate products: (label, price factor)
    options: tuple | None = None  # (attribute, [values], [price factors]) -> variants of one product
    description: str = "{name}. Genuine product, delivered across Uganda."


def colours(*names):
    return [(n, 1.0) for n in names]


T = Template
TEMPLATES = [
    # ---------------------------------------------------------------- Phones & Tablets
    T("phones-tablets", "{brand} {model} - {axis}", "smartphone", {
        "Samsung": [("Galaxy A05", 420000), ("Galaxy A05s", 480000), ("Galaxy A15", 620000), ("Galaxy A25 5G", 890000),
                    ("Galaxy A35 5G", 1250000), ("Galaxy A55 5G", 1650000), ("Galaxy S23 FE", 2300000), ("Galaxy S24", 3600000)],
        "Tecno": [("Spark Go 2024", 330000), ("Spark 20", 480000), ("Spark 20 Pro", 650000), ("Camon 30", 980000), ("Pova 6 Pro", 1100000)],
        "Infinix": [("Smart 8", 320000), ("Hot 40i", 450000), ("Hot 40", 520000), ("Hot 40 Pro", 640000), ("Note 40", 850000), ("Zero 30", 1300000)],
        "itel": [("A70", 280000), ("P55", 420000), ("S24", 480000), ("P40", 360000)],
        "Xiaomi": [("Redmi A3", 330000), ("Redmi 13C", 450000), ("Redmi Note 13", 720000), ("Redmi Note 13 Pro", 1150000), ("Poco X6", 1250000)],
        "Oppo": [("A18", 450000), ("A38", 560000), ("A58", 720000), ("Reno 11", 1600000)],
        "Apple": [("iPhone 11", 1500000), ("iPhone 12", 1900000), ("iPhone 13", 2500000), ("iPhone 14", 3100000), ("iPhone 15", 3900000)],
    }, axis=colours("Black", "Blue", "Green", "Silver"),
        options=("storage", ["64GB", "128GB", "256GB"], [1.0, 1.15, 1.35]),
        description="{name} smartphone with a long-lasting battery, dual SIM, and a sharp display. Brand new with warranty."),
    T("phones-tablets", "{brand} {model} Tablet - {axis}", "tablet", {
        "Samsung": [("Galaxy Tab A9", 650000), ("Galaxy Tab A9+", 950000), ("Galaxy Tab S9 FE", 1900000)],
        "Lenovo": [("Tab M10", 550000), ("Tab M11", 700000), ("Tab P12", 1400000)],
        "Apple": [("iPad 10th Gen", 2200000), ("iPad Air", 3300000)],
        "Xiaomi": [("Redmi Pad SE", 750000), ("Pad 6", 1500000)],
    }, axis=colours("Grey", "Silver", "Blue"), options=("storage", ["64GB", "128GB"], [1.0, 1.15]),
        description="{name} for streaming, school, and work. WiFi with long battery life."),
    T("phones-tablets", "{brand} {model} Power Bank - {axis}", "powerbank", {
        "Oraimo": [("Traveler 3 10000mAh", 60000), ("Toast 20 20000mAh", 95000), ("Traveler 4 27000mAh", 150000)],
        "Anker": [("PowerCore 10000", 120000), ("PowerCore 20000", 180000)],
        "Xiaomi": [("Redmi 10000mAh", 75000), ("Mi 20000mAh 18W", 120000)],
        "Samsung": [("25W 10000mAh", 140000)],
    }, axis=colours("Black", "White", "Blue"),
        description="{name}. Fast-charging power bank with USB-A and USB-C, keeps your phone going all day."),
    T("phones-tablets", "{brand} {model} Earbuds - {axis}", "earbuds", {
        "Oraimo": [("FreePods 4", 120000), ("FreePods Lite", 75000), ("Riff", 60000)],
        "JBL": [("Tune 130NC", 350000), ("Wave Beam", 260000), ("Vibe 200TWS", 220000)],
        "Samsung": [("Galaxy Buds FE", 450000), ("Galaxy Buds2 Pro", 900000)],
        "Sony": [("WF-C500", 320000), ("WF-1000XM5", 1400000)],
        "Apple": [("AirPods 2nd Gen", 650000), ("AirPods Pro 2", 1200000)],
    }, axis=colours("Black", "White", "Blue"),
        description="{name}. True wireless earbuds with charging case, touch controls, and clear calls."),
    T("phones-tablets", "{brand} {model} - {axis}", "charger", {
        "Oraimo": [("18W Fast Charger", 25000), ("33W Fast Charger", 45000), ("USB-C Cable 1m", 12000), ("Lightning Cable 1m", 20000)],
        "Samsung": [("25W Travel Adapter", 75000), ("45W Travel Adapter", 140000)],
        "Anker": [("Nano 20W Charger", 70000), ("USB-C to USB-C Cable 1.8m", 35000)],
    }, axis=colours("White", "Black"), description="{name}. Safe, fast charging for phones and tablets."),
    T("phones-tablets", "{brand} {model} - {axis}", "smartwatch", {
        "Samsung": [("Galaxy Watch6", 1100000), ("Galaxy Watch FE", 750000)],
        "Xiaomi": [("Redmi Watch 4", 330000), ("Smart Band 8", 180000)],
        "Oraimo": [("Watch 2 Pro", 160000), ("Watch ES", 95000)],
        "Apple": [("Watch SE", 1300000), ("Watch Series 9", 2000000)],
        "Huawei": [("Band 9", 220000), ("Watch Fit 3", 600000)],
    }, axis=colours("Black", "Silver", "Pink"),
        description="{name}. Tracks steps, heart rate, and sleep, with phone notifications on your wrist."),
    # ---------------------------------------------------------------- Computing
    T("computing", "{brand} {model} Laptop{axis}", "laptop", {
        "HP": [("250 G9 Core i3", 1600000), ("250 G10 Core i5", 2300000), ("ProBook 450 G10", 3200000), ("Pavilion 15", 2900000), ("EliteBook 840 G8", 3600000)],
        "Dell": [("Inspiron 3520", 2100000), ("Vostro 3520", 2400000), ("Latitude 5440", 3400000), ("XPS 13", 5800000)],
        "Lenovo": [("IdeaPad 1", 1500000), ("IdeaPad Slim 3", 2200000), ("ThinkPad E14", 3100000), ("ThinkBook 15", 2600000), ("Yoga Slim 7", 4200000)],
        "Asus": [("VivoBook 15", 1900000), ("ZenBook 14", 3900000), ("TUF Gaming F15", 4500000)],
        "Acer": [("Aspire 3", 1700000), ("Aspire 5", 2500000), ("Swift Go 14", 3600000)],
        "Apple": [("MacBook Air M1", 3900000), ("MacBook Air M2", 5200000), ("MacBook Pro 14 M3", 8900000)],
    }, axis=[("", 1.0), (" (Renewed)", 0.68)],
        options=("memory", ["8GB / 256GB", "8GB / 512GB", "16GB / 512GB"], [1.0, 1.12, 1.3]),
        description="{name} with a full HD display and fast SSD storage, ready for work, school, and business."),
    T("computing", "{brand} {model} Monitor", "monitor", {
        "HP": [('V22 21.5"', 450000), ('M24f 24"', 650000)],
        "Dell": [('SE2422H 24"', 600000), ('P2422H 24"', 850000), ('S2721D 27"', 1300000)],
        "Samsung": [('Essential S3 24"', 550000), ('Odyssey G5 27"', 1500000)],
        "LG": [('24MP400 24"', 520000), ('27UL500 27" 4K', 1400000)],
        "AOC": [('24B2XH 24"', 480000)],
    }, description="{name}. Crisp full HD panel with HDMI input, ideal for home and office."),
    T("computing", "{brand} {model} Mouse - {axis}", "mouse", {
        "Logitech": [("M170 Wireless", 35000), ("M185 Wireless", 45000), ("M330 Silent", 75000), ("MX Master 3S", 450000)],
        "HP": [("X200 Wireless", 30000), ("220 Silent Wireless", 45000)],
        "Dell": [("WM126 Wireless", 40000)],
        "Microsoft": [("Bluetooth", 95000)],
    }, axis=colours("Black", "Grey", "Blue", "Red"), description="{name}. Comfortable, reliable, and plug-and-play."),
    T("computing", "{brand} {model} Keyboard - {axis}", "keyboard", {
        "Logitech": [("K120 Wired", 40000), ("MK270 Wireless Combo", 120000), ("K380 Bluetooth", 150000), ("MK540 Wireless Combo", 230000)],
        "HP": [("150 Wired", 45000), ("230 Wireless Combo", 110000)],
        "Dell": [("KB216 Wired", 50000), ("KM3322W Wireless Combo", 130000)],
    }, axis=colours("Black", "White"), description="{name}. Quiet, full-size keys for everyday typing."),
    T("computing", "{brand} {model}", "flashdrive", {
        "Kingston": [("DataTraveler Exodia 32GB", 20000), ("DataTraveler Exodia 64GB", 30000), ("DataTraveler 128GB", 55000),
                     ("A400 SSD 240GB", 120000), ("A400 SSD 480GB", 190000)],
        "SanDisk": [("Cruzer Blade 32GB", 18000), ("Ultra Flair 64GB", 35000), ("Ultra Dual Drive 128GB", 65000), ("Extreme microSD 128GB", 95000)],
        "Seagate": [("Expansion 1TB External Hard Drive", 280000), ("Expansion 2TB External Hard Drive", 390000)],
        "WD": [("Elements 1TB External Hard Drive", 270000), ("My Passport 2TB", 420000)],
    }, description="{name}. Reliable storage for documents, photos, and backups."),
    T("computing", "{brand} {model} Printer", "printer", {
        "HP": [("DeskJet 2320", 260000), ("Ink Tank 315", 650000), ("LaserJet M111w", 850000)],
        "Canon": [("PIXMA G2410", 620000), ("PIXMA MG2540S", 230000), ("i-SENSYS LBP6030", 700000)],
        "Epson": [("EcoTank L3250", 820000), ("EcoTank L121", 520000)],
    }, description="{name}. Print, copy, and scan at home or in the office."),
    T("computing", "{brand} {model}", "router", {
        "TP-Link": [("TL-WR840N WiFi Router", 85000), ("Archer C6 Dual-Band Router", 190000), ("Deco M4 Mesh WiFi (2-pack)", 480000)],
        "Huawei": [("B311 4G Router", 250000), ("B535 4G+ Router", 420000)],
    }, description="{name}. Fast, stable internet for every room."),
    # ---------------------------------------------------------------- Electronics
    T("electronics", "{brand} {model} TV", "tv", {
        "Hisense": [('32" A4 HD Smart', 650000), ('43" A4 FHD Smart', 1050000), ('50" A6 4K UHD', 1600000), ('55" A6 4K UHD', 1900000), ('65" A6 4K UHD', 2900000)],
        "Samsung": [('32" T5300 HD Smart', 850000), ('43" CU7000 4K', 1500000), ('55" CU7000 4K', 2400000), ('65" CU8000 4K', 3800000)],
        "LG": [('32" LQ63 HD Smart', 800000), ('43" UR7300 4K', 1450000), ('55" UR7300 4K', 2300000)],
        "TCL": [('32" S5400 Smart', 600000), ('43" P635 4K', 1100000), ('55" C645 QLED', 2200000)],
        "Sony": [('43" X75K 4K', 1900000), ('55" X80L 4K', 3200000)],
    }, description="{name} with built-in streaming apps, HDMI and USB inputs, and a free digital tuner."),
    T("electronics", "{brand} {model} Speaker - {axis}", "speaker", {
        "JBL": [("Go 3", 180000), ("Flip 6", 520000), ("Charge 5", 750000), ("Clip 4", 260000), ("PartyBox 110", 2200000)],
        "Sony": [("SRS-XB13", 220000), ("SRS-XE200", 450000), ("SRS-XB100", 260000)],
        "Soundcore": [("Motion 300", 350000), ("Flare 2", 280000)],
        "Oraimo": [("SoundGo 3", 95000)],
    }, axis=colours("Black", "Blue", "Red", "Grey"), description="{name}. Big portable sound with Bluetooth and a long-lasting battery."),
    T("electronics", "{brand} {model} Headphones - {axis}", "headphones", {
        "Sony": [("WH-CH520", 220000), ("WH-CH720N", 520000), ("WH-1000XM5", 1600000)],
        "JBL": [("Tune 520BT", 230000), ("Tune 770NC", 480000), ("Live 660NC", 650000)],
        "Oraimo": [("BoomPop 2", 90000)],
        "Beats": [("Solo 4", 1100000)],
    }, axis=colours("Black", "White", "Blue"), description="{name}. Wireless over-ear headphones with all-day comfort."),
    T("electronics", "{brand} {model}", "soundbar", {
        "LG": [("SN4 Soundbar", 850000), ("S40Q Soundbar", 650000)],
        "Samsung": [("HW-B450 Soundbar", 750000), ("HW-C450 Soundbar", 800000)],
        "Sony": [("HT-S100F Soundbar", 500000), ("HT-S400 Soundbar", 1000000)],
        "Hisense": [("HS214 Soundbar", 450000)],
    }, description="{name}. Cinema-style sound for your TV with Bluetooth and HDMI ARC."),
    T("electronics", "{brand} {model}", "camera", {
        "Canon": [("EOS 2000D with 18-55mm Lens", 2400000), ("EOS 250D with 18-55mm Lens", 3400000)],
        "Nikon": [("D3500 with 18-55mm Lens", 2600000), ("Z30 with 16-50mm Lens", 3800000)],
        "Sony": [("ZV-E10 with 16-50mm Lens", 3600000)],
        "GoPro": [("HERO11 Black", 1900000), ("HERO12 Black", 2300000)],
    }, description="{name}. Capture sharp photos and video for events, travel, and content creation."),
    T("development-boards", "{brand} {model}", "devboard", {
        "Arduino": [("Nano", 30000), ("Mega 2560", 85000), ("Leonardo", 60000)],
        "Espressif": [("ESP8266 NodeMCU", 35000), ("ESP32-CAM", 55000), ("ESP32-S3 DevKit", 75000)],
        "Raspberry Pi": [("Pico", 35000), ("Pico W", 45000), ("Zero 2 W", 120000)],
    }, description="{name} development board for electronics, robotics, and IoT projects."),
    T("sensors-modules", "{model}", "sensor", {
        None: [("BMP280 Pressure Sensor", 18000), ("MPU6050 Gyro & Accelerometer", 22000), ("MQ-2 Gas Sensor", 15000),
               ("Soil Moisture Sensor", 10000), ("IR Obstacle Sensor", 8000), ("LDR Light Sensor Module", 6000),
               ("DS18B20 Waterproof Temperature Probe", 15000), ("Rain Drop Sensor", 9000), ("Sound Sensor Module", 8000),
               ("Flame Sensor Module", 8000)],
    }, description="{name} for Arduino, ESP32, and Raspberry Pi projects."),
    T("components-tools", "{model}", "components", {
        None: [("Resistor Kit 600pcs", 25000), ("Capacitor Assortment Kit", 30000), ("LED Kit 300pcs", 20000), ("SG90 Micro Servo", 15000),
               ("MG996R Metal Gear Servo", 35000), ("28BYJ-48 Stepper Motor with Driver", 25000), ("2-Channel 5V Relay Module", 15000),
               ("16x2 LCD with I2C Backpack", 30000), ('0.96" OLED Display', 28000), ("18650 Li-ion Battery", 15000),
               ("60W Soldering Iron", 45000), ("Digital Multimeter", 55000), ("12V 2A Power Adapter", 20000)],
    }, description="{name} for prototyping and repairs."),
    T("communication-modules", "{model}", "commsmodule", {
        None: [("ESP-01 WiFi Module", 15000), ("NRF24L01 Transceiver", 12000), ("SIM900A GSM Module", 75000),
               ("LoRa SX1278 Module", 55000), ("RFID RC522 Kit", 25000), ("NEO-M8N GPS Module", 90000)],
    }, description="{name} to add wireless connectivity to your project."),
    # ---------------------------------------------------------------- Fashion
    T("fashion", "{brand} {model} Sneakers - {axis}", "sneakers", {
        "Nike": [("Air Max 90", 480000), ("Revolution 7", 260000), ("Court Vision Low", 320000), ("Air Force 1 '07", 450000)],
        "Adidas": [("Runfalcon 3.0", 230000), ("Grand Court 2.0", 250000), ("Ultraboost Light", 750000), ("Duramo SL", 240000)],
        "Puma": [("Smash v2", 210000), ("Softride Enzo", 260000)],
        "New Balance": [("574", 420000)],
        "Skechers": [("Go Walk 6", 290000)],
    }, axis=colours("Black", "White", "Grey", "Navy"), options=("size", SHOE_SIZES, [1.0] * 7),
        description="{name}. Lightweight and cushioned for everyday wear."),
    T("fashion", "{brand} {model} - {axis}", "sandals", {
        "Adidas": [("Adilette Shower Slides", 95000)],
        "Nike": [("Victori One Slides", 110000)],
        "Puma": [("Leadcat 2.0 Slides", 90000)],
        "Bata": [("Comfit Sandals", 60000)],
        "Crocs": [("Classic Clog", 180000)],
    }, axis=colours("Black", "Navy", "White"), options=("size", SHOE_SIZES, [1.0] * 7),
        description="{name}. Soft, comfortable, and easy to wear."),
    T("fashion", "{brand} {model} - {axis}", "tshirt", {
        "Nike": [("Sportswear Club T-Shirt", 95000)],
        "Adidas": [("Essentials 3-Stripes T-Shirt", 90000)],
        "Puma": [("Essentials Logo T-Shirt", 75000)],
        "Tommy Hilfiger": [("Logo T-Shirt", 150000)],
        "Levi's": [("Housemark T-Shirt", 120000)],
    }, axis=colours("White", "Black", "Navy", "Grey", "Red"), options=("size", CLOTHING_SIZES, [1.0] * 5),
        description="{name}. Soft cotton with a classic fit."),
    T("fashion", "Women's {model} - {axis}", "dress", {
        None: [("Floral Maxi Dress", 85000), ("Ankara Print Midi Dress", 95000), ("Bodycon Dress", 75000), ("Wrap Dress", 80000), ("Shirt Dress", 70000)],
    }, axis=colours("Black", "Red", "Blue", "Green"), options=("size", CLOTHING_SIZES[:4], [1.0] * 4),
        description="{name}. Flattering fit for work, church, and weekends."),
    T("fashion", "{brand} {model} Jeans - {axis}", "jeans", {
        "Levi's": [("501 Original", 280000), ("511 Slim", 260000), ("505 Regular", 250000)],
        "Wrangler": [("Texas Regular", 210000)],
        "Lee": [("Rider Slim", 190000)],
    }, axis=[("Dark Blue", 1.0), ("Light Blue", 1.0), ("Black", 1.0)], options=("waist", ["30", "32", "34", "36", "38"], [1.0] * 5),
        description="{name}. Durable denim with a comfortable fit."),
    T("fashion", "{brand}{model} - {axis}", "bag", {
        "Samsonite": [(" Guardit 2.0 Laptop Backpack", 420000)],
        "Nike": [(" Heritage Backpack", 130000), (" Brasilia Duffel Bag", 160000)],
        "Adidas": [(" Classic Backpack", 120000)],
        None: [("Leather Shoulder Bag", 160000), ("Canvas Tote Bag", 45000), ("Women's Handbag Set (3pc)", 120000)],
    }, axis=colours("Black", "Brown", "Navy"), description="{name}. Roomy, sturdy, and built for daily use."),
    T("fashion", "{brand} {model} Watch - {axis}", "watch", {
        "Casio": [("MTP-1302D", 180000), ("F-91W", 65000), ("G-Shock GA-2100", 520000), ("Edifice EFV-100D", 380000)],
        "Fossil": [("Grant Chronograph", 650000)],
        "Citizen": [("Eco-Drive BM7100", 750000)],
        "Curren": [("8023", 95000)],
    }, axis=colours("Silver", "Black", "Gold"), description="{name}. Water-resistant analog watch with a classic look."),
    T("fashion", "{brand} {model} - {axis}", "accessories", {
        "Ray-Ban": [("Aviator Classic Sunglasses", 550000), ("Wayfarer Sunglasses", 520000)],
        "Nike": [("Club Cap", 75000)],
        "Adidas": [("Baseball Cap", 65000)],
    }, axis=colours("Black", "Brown"), description="{name}. Finish your look."),
    # ---------------------------------------------------------------- Home & Kitchen
    T("home-kitchen", "{brand} {model} Electric Kettle - {axis}", "kettle", {
        "Philips": [("HD9350 1.7L", 120000), ("HD4646 1.5L", 95000)],
        "Ramtons": [("RM/397 1.7L", 75000), ("Cordless Glass 1.8L", 90000)],
        "Kenwood": [("ZJP09 1.7L", 140000)],
        "Nunix": [("Glass 1.8L", 55000)],
        "Sayona": [("SK-1720 1.7L", 60000)],
        "Von": [("VSKS17 1.7L", 85000)],
    }, axis=colours("White", "Black", "Silver"), description="{name}. Rapid boil with automatic shut-off and boil-dry protection."),
    T("home-kitchen", "{brand} {model} Blender - {axis}", "blender", {
        "Philips": [("HR2041", 180000), ("HR2223 Series 3000", 420000)],
        "Ramtons": [("RM/327 1.5L", 170000)],
        "Kenwood": [("BLP31", 230000)],
        "Nunix": [("3-in-1", 95000)],
        "Sayona": [("SB-1500", 120000)],
        "Silver Crest": [("8500W", 110000)],
    }, axis=colours("White", "Black"), description="{name} for smoothies, juices, sauces, and soups."),
    T("home-kitchen", "{brand} {model} - {axis}", "pan", {
        "Prestige": [("Non-Stick Frying Pan 24cm", 65000), ("Non-Stick Frying Pan 28cm", 85000), ("Pressure Cooker 5L", 180000), ("Cookware Set (7pc)", 320000)],
        "Tefal": [("Day by Day Frying Pan 28cm", 110000), ("Ingenio Pan Set (3pc)", 260000)],
        None: [("Stainless Steel Saucepan Set (5pc)", 150000), ("Cast Iron Skillet 26cm", 95000)],
    }, axis=colours("Black", "Red", "Grey"), description="{name}. Even heating, easy to clean, works on gas and electric."),
    T("home-kitchen", "{brand} {model} - {axis}", "fan", {
        "Nasco": [('16" Standing Fan', 120000), ('18" Wall Fan', 110000)],
        "Sayona": [('16" Standing Fan', 115000), ("Rechargeable Fan", 140000)],
        "Ramtons": [('16" Standing Fan', 150000), ("Box Fan", 130000)],
        "Von": [("Tower Fan", 260000)],
        "Midea": [('16" Table Fan', 100000)],
    }, axis=colours("White", "Black"), description="{name}. Three speeds and quiet cooling for hot Kampala afternoons."),
    T("home-kitchen", "{brand} {model} Microwave", "microwave", {
        "Samsung": [("MS23K3513AS 23L Solo", 480000), ("ME731K 20L Grill", 380000)],
        "LG": [("MS2042DB 20L", 390000), ("NeoChef 25L", 580000)],
        "Ramtons": [("RM/459 20L", 330000)],
        "Hisense": [("H20MOWS 20L", 320000)],
    }, description="{name}. Quick reheating and defrosting with easy controls."),
    T("home-kitchen", "{brand} {model} Fridge - {axis}", "fridge", {
        "Hisense": [("RD-13DR 100L Single Door", 780000), ("RD-23DR 176L Double Door", 1150000)],
        "LG": [("GN-B272 210L Double Door", 1900000)],
        "Samsung": [("RT20 203L Double Door", 1850000)],
        "Ramtons": [("RF/220 90L Single Door", 690000)],
    }, axis=colours("Silver", "Black"), description="{name}. Energy-efficient cooling with adjustable shelves."),
    T("home-kitchen", "{brand} {model}", "smallappliance", {
        "Philips": [("GC122 Dry Iron", 60000), ("GC1740 Steam Iron", 110000)],
        "Ramtons": [("RM/566 Dry Iron", 55000), ("2-Burner Gas Cooker", 180000)],
        "Sayona": [("Single Electric Hot Plate", 70000), ("Double Electric Hot Plate", 110000)],
        "Nunix": [("Rice Cooker 1.8L", 95000)],
        "Kenwood": [("TCP01 2-Slice Toaster", 120000)],
    }, description="{name}. Dependable everyday home appliance."),
    T("home-kitchen", "{model} - {axis}", "bedding", {
        None: [("Cotton Bedsheet Set (Queen)", 95000), ("Cotton Bedsheet Set (King)", 115000), ("Duvet Cover Set", 140000),
               ("Microfibre Pillows (Pair)", 55000), ("Blackout Curtains (2 Panels)", 120000), ("Bath Towel Set (3pc)", 65000),
               ("Anti-Slip Doormat", 25000)],
    }, axis=colours("White", "Grey", "Blue", "Beige"), description="{name}. Soft, durable, and easy to wash."),
    # ---------------------------------------------------------------- Health & Beauty
    T("health-beauty", "{brand} {model}{axis}", "skincare", {
        "Nivea": [("Perfect & Radiant Body Lotion 400ml", 28000), ("Men Deep Clean Face Wash 100ml", 22000),
                  ("Soft Moisturising Cream 200ml", 25000), ("Black & White Roll-On 50ml", 15000)],
        "Vaseline": [("Intensive Care Cocoa Radiant Lotion 400ml", 24000), ("Petroleum Jelly 250ml", 12000)],
        "Dove": [("Beauty Cream Bar (4-pack)", 25000), ("Deeply Nourishing Body Wash 500ml", 30000)],
        "CeraVe": [("Moisturising Cream 340g", 95000), ("Hydrating Cleanser 236ml", 85000)],
        "Neutrogena": [("Hydro Boost Water Gel 50ml", 90000)],
        "Garnier": [("Micellar Cleansing Water 400ml", 45000)],
    }, axis=[("", 1.0), (" (Twin Pack)", 1.85)], description="{name}. Everyday skin care that leaves skin soft and healthy."),
    T("health-beauty", "{brand} {model}", "clipper", {
        "Philips": [("HC3505 Hair Clipper", 95000), ("OneBlade QP2520", 160000), ("BT3221 Beard Trimmer", 130000)],
        "Kemei": [("KM-809A Hair Clipper", 55000), ("KM-1990 Trimmer", 65000)],
        "Wahl": [("Magic Clip Cordless", 320000)],
        "Remington": [("D3010 Hair Dryer", 140000), ("S1005 Hair Straightener", 110000)],
    }, description="{name}. Salon results at home."),
    T("health-beauty", "{brand} {model}", "perfume", {
        "Hugo Boss": [("Bottled EDT 100ml", 420000)],
        "Calvin Klein": [("CK One EDT 100ml", 260000)],
        "Davidoff": [("Cool Water EDT 125ml", 230000)],
        "Versace": [("Eros EDT 100ml", 480000)],
        "Lattafa": [("Asad EDP 100ml", 120000), ("Khamrah EDP 100ml", 140000)],
        "Armaf": [("Club de Nuit Intense 105ml", 190000)],
    }, description="{name}. Long-lasting fragrance in a gift-ready box."),
    T("health-beauty", "{brand} {model}", "haircare", {
        "Cantu": [("Shea Butter Leave-In Conditioner 340g", 55000), ("Curl Activator Cream 355ml", 55000)],
        "ORS": [("Olive Oil Hair Lotion 250ml", 35000)],
        "TRESemmé": [("Keratin Smooth Shampoo 700ml", 60000)],
        "Dark and Lovely": [("Relaxer Kit", 30000)],
    }, description="{name}. Nourishing care for healthy, manageable hair."),
    T("health-beauty", "{brand} {model}", "healthcare", {
        "Oral-B": [("Pro 2 Electric Toothbrush", 180000)],
        "Colgate": [("Max Fresh Toothpaste 150ml (3-pack)", 18000)],
        "Centrum": [("Multivitamin (30 tablets)", 65000)],
        "Seven Seas": [("Cod Liver Oil (100 capsules)", 75000)],
        "Omron": [("M2 Blood Pressure Monitor", 220000)],
        "Accu-Chek": [("Instant Glucometer", 180000)],
    }, description="{name}. Everyday health and personal care."),
    # ---------------------------------------------------------------- Supermarket
    T("supermarket", "{brand} {model}{axis}", "groceries", {
        "Mukwano": [("Cooking Oil 1L", 12000, "oil"), ("Cooking Oil 3L", 33000, "oil"), ("Cooking Oil 5L", 52000, "oil")],
        "Kakira": [("Sugar 1kg", 5500), ("Sugar 2kg", 10500)],
        "Tilda": [("Basmati Rice 1kg", 14000, "rice"), ("Basmati Rice 5kg", 62000, "rice")],
        "Daawat": [("Basmati Rice 5kg", 58000, "rice")],
        "Azam": [("Wheat Flour 2kg", 9000)],
        "Pembe": [("Maize Flour 2kg", 7500)],
    }, axis=[("", 1.0), (" (Pack of 3)", 2.85)], description="{name}. Kitchen staple at a great price."),
    T("supermarket", "{brand} {model}", "beverage", {
        "Nescafé": [("Classic Coffee 200g", 25000), ("Gold Coffee 100g", 32000)],
        "Star Café": [("Ground Coffee 250g", 15000)],
        "Lipton": [("Yellow Label Tea (100 bags)", 12000)],
        "Coca-Cola": [("Coke 500ml (12-pack)", 22000)],
        "Minute Maid": [("Apple Juice 1L", 8000)],
        "Rwenzori": [("Mineral Water 1.5L (12-pack)", 18000)],
        "Fresh Dairy": [("UHT Milk 500ml (12-pack)", 24000)],
    }, description="{name}. Delivered to your door."),
    T("supermarket", "{brand} {model}", "household", {
        "OMO": [("Washing Powder 1kg", 11000), ("Washing Powder 3kg", 28000)],
        "Sunlight": [("Bar Soap 1kg", 7000)],
        "Jik": [("Bleach 750ml", 6000)],
        "Harpic": [("Toilet Cleaner 1L", 12000)],
        "Dettol": [("Antiseptic Liquid 500ml", 18000)],
        "Pampers": [("Baby-Dry Size 4 (62 diapers)", 85000)],
        "Huggies": [("Dry Comfort Size 3 (64 diapers)", 80000)],
    }, description="{name}. Household essentials, delivered."),
    T("supermarket", "{brand} {model}{axis}", "snacks", {
        "Pringles": [("Original 165g", 14000)],
        "Cadbury": [("Dairy Milk 80g", 7000)],
        "Nutella": [("Hazelnut Spread 350g", 25000)],
        "Kellogg's": [("Corn Flakes 500g", 19000)],
        "Quaker": [("Oats 1kg", 22000)],
    }, axis=[("", 1.0), (" (Pack of 6)", 5.6)], description="{name}. A treat for the whole family."),
    # ---------------------------------------------------------------- Sports & Fitness
    T("sports-fitness", "{brand} {model}", "ball", {
        "Adidas": [("Tiro League Football", 110000), ("Starlancer Football", 65000)],
        "Nike": [("Strike Football", 95000), ("Premier League Pitch Football", 85000)],
        "Puma": [("Orbita Football", 80000)],
        "Molten": [("BG3800 Basketball", 180000), ("V5M Volleyball", 190000)],
        "Spalding": [("TF-250 Basketball", 160000)],
    }, description="{name}. Match-quality ball for training and games."),
    T("sports-fitness", "{model} - {axis}", "dumbbells", {
        None: [("Vinyl Dumbbells 2 x 2kg", 60000), ("Vinyl Dumbbells 2 x 5kg", 130000), ("Adjustable Dumbbell Set 20kg", 320000),
               ("Kettlebell 8kg", 110000), ("Resistance Bands Set (5pc)", 55000), ("Skipping Rope", 20000), ("Ab Roller Wheel", 45000),
               ("Push-Up Bars", 40000)],
    }, axis=colours("Black", "Red", "Blue"), description="{name} for home workouts and strength training."),
    T("sports-fitness", "{model} - {axis}", "yogamat", {
        None: [("Yoga Mat 6mm", 50000), ("Yoga Mat 10mm NBR", 75000), ("Yoga Blocks (Pair)", 30000), ("Foam Roller", 55000)],
    }, axis=colours("Purple", "Blue", "Green", "Pink", "Black"), description="{name}. Non-slip support for yoga, pilates, and stretching."),
    T("sports-fitness", "{brand} {model} - {axis}", "sportswear", {
        "Nike": [("Dri-FIT Training Shorts", 110000), ("Pro Leggings", 150000)],
        "Adidas": [("Tiro 23 Track Pants", 170000), ("Own The Run Jacket", 240000)],
        "Puma": [("teamGOAL Jersey", 120000)],
    }, axis=colours("Black", "Navy", "Grey"), options=("size", CLOTHING_SIZES[:4], [1.0] * 4),
        description="{name}. Breathable sportswear that moves with you."),
    T("sports-fitness", "{model}", "outdoor", {
        None: [('Mountain Bike 26" 21-Speed', 850000), ('Kids Bicycle 16"', 380000), ("Camping Tent (4-Person)", 290000), ("Cooler Box 25L", 150000)],
    }, description="{name}. Built for adventures and weekends outdoors."),
]


def _round_price(value):
    """Round to the nearest UGX 1,000 (or 500 below 10,000), like shelf prices."""
    step = 500 if value < 10000 else 1000
    return max(step, int(round(value / step)) * step)


def _combos():
    """Every (template, brand, model, base price, photo group, axis label, axis factor) combination."""
    for template in TEMPLATES:
        for brand, models in template.makes.items():
            for entry in models:
                model, base = entry[0], entry[1]
                photo = entry[2] if len(entry) > 2 else template.photo
                for label, factor in template.axis:
                    yield template, brand, model, base, photo, label, factor


def available():
    return sum(1 for _ in _combos())


def generate(count, *, seed=2026, taken_slugs=(), taken_skus=()):
    """
    Build up to `count` product specs. Returns a list of dicts with the
    product fields, `brand_name`, `category_slug`, `photo_group`, and a list
    of `variants`; `created_at` spreads products over the last six months.
    """
    rng = random.Random(seed)
    combos = list(_combos())
    rng.shuffle(combos)
    combos = combos[:count]

    slugs, skus = set(taken_slugs), set(taken_skus)
    now = timezone.now()
    specs = []
    for index, (template, brand, model, base, photo, label, factor) in enumerate(combos):
        name = " ".join(template.name.format(brand=brand or "", model=model, axis=label).split()).strip(" -")
        # Product.slug is a 50-char SlugField; leave room for a "-NN" dedupe suffix.
        slug = base_slug = slugify(name)[:46].rstrip("-")
        n = 2
        while slug in slugs:
            slug = f"{base_slug}-{n}"
            n += 1
        slugs.add(slug)

        price = _round_price(base * factor * rng.uniform(0.92, 1.08))
        on_sale = rng.random() < 0.3
        roll = rng.random()
        # 8% sold out, 14% running low, the rest healthy stock.
        stock_for = (lambda: 0) if roll < 0.08 else (lambda: rng.randint(1, 5)) if roll < 0.22 else (lambda: rng.randint(6, 80))

        attr, values, factors = template.options or (None, [None], [1.0])
        variants = []
        for value, opt_factor in zip(values, factors, strict=True):
            sku = f"DMO-{index:05d}" + (f"-{slugify(value).upper()}" if value else "")
            while sku in skus:
                sku += "X"
            skus.add(sku)
            variants.append({
                "sku": sku,
                "attributes": {attr: value} if attr else {},
                "price_override_cents": _round_price(price * opt_factor) if opt_factor != 1.0 else None,
                "stock_quantity": stock_for(),
            })

        specs.append({
            "name": name,
            "slug": slug,
            "description": template.description.format(name=name),
            "price": price,
            "compare_at_price": _round_price(price * rng.uniform(1.1, 1.35)) if on_sale else None,
            "is_featured": rng.random() < 0.08,
            "category_slug": template.category,
            "brand_name": brand,
            "photo_group": photo,
            "variants": variants,
            "created_at": now - timedelta(days=rng.uniform(0, 180)),
        })
    return specs
