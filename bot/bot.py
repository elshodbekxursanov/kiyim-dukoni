"""VELORA Telegram bot: /start, menu button and Mini App launch (aiogram 3).

Status notifications are sent by the backend (apps/notifications) via the Bot API,
so this process only handles user commands.
"""
import asyncio
import logging
import os

from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command, CommandStart
from aiogram.types import (InlineKeyboardButton, InlineKeyboardMarkup, MenuButtonWebApp, Message, WebAppInfo)

TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
WEBAPP_URL = os.environ["MINIAPP_URL"]  # must be HTTPS in production
dp = Dispatcher()

TEXT = {
    "uz": "VELORA — premium kiyim do'koni.\nKatalogni ochish uchun tugmani bosing 👇",
    "ru": "VELORA — магазин премиальной одежды.\nНажмите кнопку, чтобы открыть каталог 👇",
}


def kb(lang: str) -> InlineKeyboardMarkup:
    label = "🛍 Do'konni ochish" if lang != "ru" else "🛍 Открыть магазин"
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text=label, web_app=WebAppInfo(url=WEBAPP_URL))]])


@dp.message(CommandStart())
async def start(m: Message):
    lang = "ru" if (m.from_user and m.from_user.language_code == "ru") else "uz"
    await m.answer(TEXT[lang], reply_markup=kb(lang))


@dp.message(Command("help"))
async def help_(m: Message):
    await m.answer("Savollar / Вопросы: +998 71 200 00 00")


@dp.message(F.text)
async def fallback(m: Message):
    lang = "ru" if (m.from_user and m.from_user.language_code == "ru") else "uz"
    await m.answer(TEXT[lang], reply_markup=kb(lang))


async def main():
    logging.basicConfig(level=logging.INFO)
    bot = Bot(TOKEN)
    await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text="VELORA", web_app=WebAppInfo(url=WEBAPP_URL)))
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
