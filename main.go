package main

import (
	"net/http"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type CartItem struct {
	ID     uint    `gorm:"primaryKey"`
	UserID uint
	Name   string
	Price  float64
	Qty    int
}

var db *gorm.DB

func main() {
	dsn := "root@tcp(localhost:3306)/tokokopi?charset=utf8mb4&parseTime=True&loc=Local"
	var err error
	db, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		panic("failed to connect database")
	}

	// Auto migrate
	db.AutoMigrate(&CartItem{})

	r := gin.Default()

	// Pasang middleware CORS
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:3000", "http://127.0.0.1:3000"}, // tambahkan kedua origin ini
		AllowMethods:     []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))


	// Middleware set userID dummy (harusnya dari auth)
	r.Use(func(c *gin.Context) {
		c.Set("userID", uint(1)) // contoh user id 1
		c.Next()
	})

	r.GET("/api/cart", getCart)
	r.POST("/api/cart/add", addCart)
	r.POST("/api/cart/remove", removeCart)
	r.POST("/api/cart/update", updateCart)
	r.POST("/api/cart/clear", clearCart)


	r.Run(":8080")
}

func getCart(c *gin.Context) {
	userID := c.GetUint("userID")
	var items []CartItem
	db.Where("user_id = ?", userID).Find(&items)

	var cart []gin.H
	for _, i := range items {
		cart = append(cart, gin.H{
			"name":  i.Name,
			"price": i.Price,
			"qty":   i.Qty,
		})
	}
	c.JSON(http.StatusOK, cart)
}

func addCart(c *gin.Context) {
	userID := c.GetUint("userID")
	var json struct {
		Name  string  `json:"name"`
		Price float64 `json:"price"`
	}
	if err := c.ShouldBindJSON(&json); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var item CartItem
	result := db.Where("user_id = ? AND name = ? AND price = ?", userID, json.Name, json.Price).First(&item)
	if result.Error != nil && result.Error != gorm.ErrRecordNotFound {
		c.JSON(http.StatusInternalServerError, gin.H{"error": result.Error.Error()})
		return
	}

	if result.RowsAffected == 0 {
		item = CartItem{
			UserID: userID,
			Name:   json.Name,
			Price:  json.Price,
			Qty:    1,
		}
		db.Create(&item)
	} else {
		item.Qty++
		db.Save(&item)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Added to cart"})
}

func removeCart(c *gin.Context) {
	userID := c.GetUint("userID")
	var json struct {
		Name  string  `json:"name"`
		Price float64 `json:"price"`
	}
	if err := c.ShouldBindJSON(&json); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var item CartItem
	result := db.Where("user_id = ? AND name = ? AND price = ?", userID, json.Name, json.Price).First(&item)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusOK, gin.H{"message": "Item not found, assumed removed"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": result.Error.Error()})
		return
	}

	// Hapus langsung tanpa kurangi qty
	if err := db.Delete(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Item removed completely"})
}


func updateCart(c *gin.Context) {
	userID := c.GetUint("userID")
	var json struct {
		Name  string  `json:"name"`
		Price float64 `json:"price"`
		Qty   int     `json:"qty"`
	}
	if err := c.ShouldBindJSON(&json); err != nil || json.Qty < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input"})
		return
	}

	var item CartItem
	result := db.Where("user_id = ? AND name = ? AND price = ?", userID, json.Name, json.Price).First(&item)
	if result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Item not found"})
		return
	}

	item.Qty = json.Qty
	if err := db.Save(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Qty updated"})
}

func clearCart(c *gin.Context) {
	userID := c.GetUint("userID")

	if err := db.Where("user_id = ?", userID).Delete(&CartItem{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to clear cart"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Cart cleared"})
}

